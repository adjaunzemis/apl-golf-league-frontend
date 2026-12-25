import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectModule } from 'primeng/select';
import {
  Component,
  ElementRef,
  OnInit,
  inject,
  DestroyRef,
  ChangeDetectionStrategy,
  viewChild,
  ChangeDetectorRef,
  signal,
  computed,
  effect,
  untracked,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

import { NotificationService } from 'src/app/notifications/notification.service';
import { PaymentsService } from '../payments.service';
import {
  TournamentEntryFeeOrderCreate,
  TournamentEntryFeePaymentInfo,
} from '../../shared/payment.model';
import { GolfersService } from '../../golfers/golfers.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { PayPalSdkService } from '../paypal-sdk.service';
import { PayPalCheckout } from '../paypal-checkout';
import { isDuplicateGolferRow, uniqueGolfersValidator } from '../payment-validation';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { formDialogActions, formDialogBody } from 'src/app/shared/form-dialog/form-dialog';

type GolferPaymentForm = FormGroup<{
  golfer: FormControl<string>;
}>;

import { LoggerService } from 'src/app/shared/logger.service';

@Component({
  selector: 'app-tournament-entry-fee-payment',
  templateUrl: './tournament-entry-fee-payment.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    ProgressSpinnerModule,
    ReactiveFormsModule,
    AutoCompleteModule,
    ButtonModule,
    SelectModule,
    SectionErrorComponent,
  ],
})
export class TournamentEntryFeePaymentComponent implements OnInit {
  protected readonly formDialogBody = formDialogBody;
  protected readonly formDialogActions = formDialogActions;
  private log = inject(LoggerService).scoped('TournamentEntryFeePaymentComponent');
  private cdr = inject(ChangeDetectorRef);
  readonly paypalElement = viewChild.required<ElementRef>('paypal');

  public ref = inject(DynamicDialogRef);
  public config = inject(DynamicDialogConfig);
  private formBuilder = inject(NonNullableFormBuilder);
  private notificationService = inject(NotificationService);
  private paymentsService = inject(PaymentsService);
  private golfersService = inject(GolfersService);
  private seasonsService = inject(SeasonsService);
  private tournamentsService = inject(TournamentsService);

  /** The active season's year, for the payment records; 0 until the season list loads. */
  year = 0;
  readonly seasons = this.seasonsService.seasons;

  /** Set once this dialog has asked for this season's tournaments; never offer another season's. */
  private readonly requestedTournaments = signal(false);
  readonly tournamentList = this.tournamentsService.list;
  readonly tournaments = computed(() =>
    this.requestedTournaments() ? (this.tournamentList.value() ?? []) : [],
  );
  selectedTournament: TournamentInfo | null = null;

  /** The chosen tournament's existing entry fee records, from PaymentsService. */
  readonly paymentInfo = this.paymentsService.tournamentEntryFeePaymentInfo;
  private get tournamentEntryFeePaymentInfoList(): TournamentEntryFeePaymentInfo[] {
    return this.paymentInfo.value() ?? [];
  }

  readonly golferOptions = computed(() => this.golfersService.allGolfers.value() ?? []);
  readonly golferNameOptions = computed(() => this.golferOptions().map((g) => g.name));
  filteredGolferNameOptionsArray: string[][] = [];

  tournamentPaymentForm = this.formBuilder.group({
    tournament: new FormControl<TournamentInfo | null>(null, [Validators.required]),
    golferPayments: this.formBuilder.array<GolferPaymentForm>([], {
      validators: uniqueGolfersValidator,
    }),
  });

  get isLoadingTournaments(): boolean {
    if (this.seasons.error()) {
      return false;
    }
    return (
      !this.requestedTournaments() || (!this.tournamentList.value() && !this.tournamentList.error())
    );
  }
  /** A tournament is chosen and its payment records haven't arrived (or failed) yet. */
  get isLoadingPaymentInfoList(): boolean {
    return !!this.selectedTournament && !this.paymentInfo.value() && !this.paymentInfo.error();
  }

  /** True while an approved PayPal payment is being saved to our database. */
  readonly recordingPayment = signal(false);

  /** PayPal's SDK couldn't load (no PayPal config on the API, or the script was blocked). */
  readonly paypalUnavailable = signal(false);
  private paypalSdk = inject(PayPalSdkService);
  private destroyed = false;
  private readonly checkout = new PayPalCheckout(
    {
      payments: this.paymentsService,
      notifications: this.notificationService,
      log: this.log,
      ref: this.ref,
      recording: this.recordingPayment,
    },
    () => this.paymentOrder(),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
    // Entry fees are for the active season's tournaments: list them once the season list is in.
    effect(() => {
      const season = this.seasonsService.activeSeason();
      if (season) {
        untracked(() => {
          this.year = season.year;
          this.tournamentsService.getList(season.year);
          this.requestedTournaments.set(true);
        });
      }
    });
  }

  ngOnInit(): void {
    this.golfersService.getAllGolfers();
    this.seasonsService.getSeasons();

    this.tournamentPaymentForm.controls.tournament.valueChanges.subscribe((tournament) => {
      this.cdr.markForCheck();
      this.selectedTournament = tournament;
      if (tournament) {
        this.paymentsService.getTournamentEntryFeePaymentInfoList(tournament.id);
      }
    });

    this.addNewGolferPaymentForm();

    this.renderPayPalButtons();
  }

  /**
   * Loads PayPal's SDK, once per page, with the API's client id (backend #505) and renders its
   * buttons. If it can't load, the dialog says so and offers Retry.
   */
  renderPayPalButtons(): void {
    this.paypalUnavailable.set(false);
    this.paypalSdk
      .load()
      .then((paypal) => {
        if (this.destroyed) return; // the dialog closed while the SDK loaded
        return paypal
          .Buttons({
            onClick: (_data, actions) => {
              // The tournament's payment records are needed to record the payment against them
              if (this.selectedTournament && this.paymentInfo.error()) {
                this.notificationService.showError(
                  'Payment Error',
                  "Couldn't load payment details. Please retry loading them, then try again.",
                  5000,
                );
                return actions.reject();
              }
              if (this.isLoadingTournaments || this.isLoadingPaymentInfoList) {
                this.notificationService.showError(
                  'Payment Error',
                  'Still loading payment details, please try again in a moment.',
                  5000,
                );
                return actions.reject();
              }
              if (!this.tournamentPaymentForm.valid) {
                this.notificationService.showError(
                  'Payment Error',
                  'Must complete form before submitting payment!',
                  5000,
                );
                return actions.reject();
              }
              if (this.getGolferPaymentsArray().controls.some((_, idx) => !this.rowAmount(idx))) {
                this.notificationService.showError(
                  'Payment Error',
                  "Remove golfers who aren't signed up for this tournament or have already paid.",
                  5000,
                );
                return actions.reject();
              }
              return actions.resolve();
            },
            createOrder: this.checkout.createOrder,
            onApprove: this.checkout.onApprove,
            onCancel: () => {
              this.notificationService.showWarning('Payment Cancelled', 'Payment cancelled!', 5000);
            },
            onError: this.checkout.onError,
          })
          .render(this.paypalElement().nativeElement);
      })
      .catch((err: unknown) => {
        this.log.error("PayPal's SDK couldn't load", err);
        this.paypalUnavailable.set(true);
      });
  }

  /** The order the backend creates: the tournament and each row's golfer, never an amount. */
  private paymentOrder(): TournamentEntryFeeOrderCreate {
    if (!this.selectedTournament) throw new Error('No tournament selected');
    return {
      kind: 'TOURNAMENT_ENTRY_FEES',
      tournament_id: this.selectedTournament.id,
      items: this.getGolferPaymentsArray().controls.map((row) => ({
        golfer_id: this.golferId(row.getRawValue().golfer),
      })),
    };
  }

  /** The id of a golfer the form accepted (`checkGolferName` only accepts listed names). */
  private golferId(name: string): number {
    const golfer = this.golferOptions().find((g) => g.name === name);
    if (!golfer) throw new Error(`No golfer named '${name}'`);
    return golfer.id;
  }

  /** Row `idx`'s golfer's entry fee record for the tournament, made when they signed up. */
  private rowRecord(idx: number): TournamentEntryFeePaymentInfo | undefined {
    const name = this.getGolferPaymentsArray().at(idx)?.getRawValue().golfer;
    const golferId = this.golferOptions().find((g) => g.name === name)?.id;
    if (golferId === undefined) return undefined;
    return this.tournamentEntryFeePaymentInfoList.find((info) => info.golfer_id === golferId);
  }

  /**
   * Row `idx`'s fee, shown beside the golfer: member or non-member, as fixed when they signed up
   * (backend #394), or why there's nothing to pay. Empty until a golfer is chosen.
   */
  rowFee(idx: number): string {
    const name = this.getGolferPaymentsArray().at(idx)?.getRawValue().golfer;
    if (!name || !this.golferNameOptions().includes(name) || !this.paymentInfo.value()) return '';
    const record = this.rowRecord(idx);
    if (!record) return 'Not signed up';
    if (!this.rowAmount(idx)) return 'Already paid';
    return record.type;
  }

  /** What row `idx` costs: what's left on the golfer's entry fee record, or 0 if none. */
  rowAmount(idx: number): number {
    const record = this.rowRecord(idx);
    if (!record || record.is_paid) return 0;
    return Math.max(record.amount_due - record.amount_paid, 0);
  }

  /** The total of the rows' amounts. PayPal shows what the backend charges, the same amounts. */
  getPaymentTotalAmount(): number {
    return this.getGolferPaymentsArray().controls.reduce(
      (total, _, idx) => total + this.rowAmount(idx),
      0,
    );
  }

  getGolferPaymentsArray(): FormArray<GolferPaymentForm> {
    return this.tournamentPaymentForm.controls.golferPayments;
  }

  /** True if row `idx` repeats a golfer from an earlier row. */
  isDuplicateRow(idx: number): boolean {
    return isDuplicateGolferRow(this.getGolferPaymentsArray(), idx);
  }

  addNewGolferPaymentForm(): void {
    const newGolferPaymentForm: GolferPaymentForm = this.formBuilder.group({
      golfer: ['', [Validators.required, this.checkGolferName.bind(this)]],
    });

    this.getGolferPaymentsArray().push(newGolferPaymentForm);
    this.filteredGolferNameOptionsArray.push([]);
  }

  removeNewGolferPaymentForm(idx: number): void {
    this.getGolferPaymentsArray().removeAt(idx);
    this.filteredGolferNameOptionsArray.splice(idx, 1);
  }

  filterGolfers(event: AutoCompleteCompleteEvent, idx: number): void {
    const query = event.query.toLowerCase();
    this.filteredGolferNameOptionsArray[idx] = this.golferNameOptions().filter((option) =>
      option.toLowerCase().includes(query),
    );
  }

  onCancelClick(): void {
    this.ref.close();
  }

  private checkGolferName(control: AbstractControl<string>): ValidationErrors | null {
    if (this.golferNameOptions().indexOf(control.value) === -1) {
      return { golferNameInvalid: true };
    }
    return null;
  }
}
