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
import { finalize } from 'rxjs';

import { NotificationService } from 'src/app/notifications/notification.service';
import { PaymentsService } from '../payments.service';
import {
  TournamentEntryFeePaymentInfo,
  TournamentEntryFeePaypalTransaction,
  LeagueDuesPaypalTransactionItem,
} from '../../shared/payment.model';
import { GolfersService } from '../../golfers/golfers.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { PayPalSdkService } from '../paypal-sdk.service';
import { isDuplicateGolferRow, uniqueGolfersValidator } from '../payment-validation';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { formDialogActions, formDialogBody } from 'src/app/shared/form-dialog/form-dialog';

type GolferPaymentForm = FormGroup<{
  golfer: FormControl<string>;
  type: FormControl<string>;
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

  typeOptions = ['Member Fee', 'Non-Member Fee'];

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
              return actions.resolve();
            },
            createOrder: (_data, actions) => {
              return actions.order.create({
                purchase_units: [
                  {
                    description: this.getPaymentDescription(),
                    amount: {
                      currency_code: 'USD',
                      value: this.getPaymentTotalAmount(),
                    },
                  },
                ],
              });
            },
            onApprove: async (_data, actions) => {
              const order = await actions.order.capture();

              if (order.status !== 'COMPLETED') {
                this.notificationService.showError(
                  'Payment Error',
                  "ERROR: Payment was not 'COMPLETED' - please contact treasurer or webmaster!",
                  10000,
                );
                return;
              }

              try {
                const transactionItems: LeagueDuesPaypalTransactionItem[] = [];
                for (const golferPaymentForm of this.getGolferPaymentsArray().controls) {
                  const { golfer: golferName, type } = golferPaymentForm.getRawValue();

                  let matched = false;
                  for (const info of this.tournamentEntryFeePaymentInfoList) {
                    if (
                      info.golfer_name.toLowerCase() === golferName.toLowerCase() &&
                      info.type.toLowerCase() === type.toLowerCase()
                    ) {
                      matched = true;
                      transactionItems.push({
                        id: info.id,
                        golfer_id: info.golfer_id,
                        type: info.type,
                      });
                      break;
                    }
                  }

                  if (!matched) {
                    const golfer = this.golferOptions().find(
                      (g) => g.name.toLowerCase() === golferName.toLowerCase(),
                    );
                    if (golfer) {
                      transactionItems.push({
                        golfer_id: golfer.id,
                        type: type,
                      });
                    }
                  }
                }

                const payerGivenName = order.payer?.name?.given_name || '';
                const payerSurname = order.payer?.name?.surname || '';
                const payerEmail = order.payer?.email_address || '';

                const transaction: TournamentEntryFeePaypalTransaction = {
                  year: this.year,
                  tournament_id: this.selectedTournament?.id || 0,
                  amount: Number(order.purchase_units[0].amount.value),
                  description: order.purchase_units[0].description ?? this.getPaymentDescription(),
                  items: transactionItems,
                  resource_id: order.id,
                  update_time: order.update_time,
                  payer_name: `${payerGivenName} ${payerSurname}`,
                  payer_email: payerEmail,
                };

                this.recordingPayment.set(true);
                this.paymentsService
                  .postTournamentEntryFeePaypalTransaction(transaction)
                  .pipe(finalize(() => this.recordingPayment.set(false)))
                  .subscribe({
                    next: () => {
                      this.notificationService.showSuccess(
                        'Payment Success',
                        'Payment was successful!',
                        5000,
                      );
                      this.ref.close(true);
                    },
                    error: (err: unknown) => this.reportUnrecordedPayment(order.id, err),
                  });
              } catch (err) {
                this.reportUnrecordedPayment(order.id, err);
              }
            },
            onCancel: () => {
              this.notificationService.showWarning('Payment Cancelled', 'Payment cancelled!', 5000);
            },
            onError: (err) => {
              this.notificationService.showError(
                'Payment Error',
                'Error processing PayPal payment - please contact treasurer or webmaster!',
                10000,
              );
              this.log.error('PayPal payment failed', err);
            },
          })
          .render(this.paypalElement().nativeElement);
      })
      .catch((err: unknown) => {
        this.log.error("PayPal's SDK couldn't load", err);
        this.paypalUnavailable.set(true);
      });
  }

  /**
   * PayPal has charged the payer, but we couldn't record it. Tell them, with the PayPal order id so
   * the treasurer can match it up, and close the dialog (false = not recorded) so the PayPal
   * buttons can't be used to pay a second time.
   */
  private reportUnrecordedPayment(orderId: string, err: unknown): void {
    this.notificationService.showError(
      'Payment Not Recorded',
      `Your payment went through PayPal, but we couldn't record it. Please contact the treasurer or webmaster with PayPal order ID ${orderId}.`,
      30000,
    );
    this.log.error(`Payment not recorded (PayPal order ${orderId})`, err);
    this.ref.close(false);
  }

  private getPaymentDescription(): string {
    return `APL Tournament Entry Fee (${this.selectedTournament?.name}), ${this.getGolferPaymentsArray().length} ${this.getGolferPaymentsArray().length > 1 ? 'golfers' : 'golfer'}`;
  }

  /** What row `idx` costs, by its fee type, shown beside it; 0 until a type is chosen. */
  rowAmount(idx: number): number {
    const type = this.getGolferPaymentsArray().at(idx)?.controls.type.value;
    if (type === 'Member Fee') return this.selectedTournament?.members_entry_fee ?? 0;
    if (type === 'Non-Member Fee') return this.selectedTournament?.non_members_entry_fee ?? 0;
    return 0;
  }

  getPaymentTotalAmount(): number {
    if (!this.selectedTournament) return 0;
    let total = 0;
    for (const golferPaymentForm of this.getGolferPaymentsArray().controls) {
      const type = golferPaymentForm.controls.type.value;
      if (type === 'Member Fee') {
        total += this.selectedTournament.members_entry_fee;
      } else if (type === 'Non-Member Fee') {
        total += this.selectedTournament.non_members_entry_fee;
      }
    }
    return total;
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
      type: ['Member Fee', [Validators.required]],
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
