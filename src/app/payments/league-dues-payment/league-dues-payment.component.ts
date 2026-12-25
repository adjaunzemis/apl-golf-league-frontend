import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SkeletonModule } from 'primeng/skeleton';
import { SelectModule } from 'primeng/select';
import {
  Component,
  ElementRef,
  OnInit,
  inject,
  DestroyRef,
  ChangeDetectionStrategy,
  viewChild,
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
import { LeagueDuesOrderCreate, LeagueDuesPaymentInfo } from '../../shared/payment.model';
import { GolfersService } from '../../golfers/golfers.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { retryFailed } from 'src/app/shared/request-state';
import { PayPalSdkService } from '../paypal-sdk.service';
import { PayPalCheckout } from '../paypal-checkout';
import { isDuplicateGolferRow, uniqueGolfersValidator } from '../payment-validation';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { formDialogActions, formDialogBody } from 'src/app/shared/form-dialog/form-dialog';

type GolferPaymentForm = FormGroup<{
  golfer: FormControl<string>;
  type: FormControl<string>;
}>;

import { LoggerService } from 'src/app/shared/logger.service';

@Component({
  selector: 'app-league-dues-payment',
  templateUrl: './league-dues-payment.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    ProgressSpinnerModule,
    ReactiveFormsModule,
    AutoCompleteModule,
    ButtonModule,
    SkeletonModule,
    SelectModule,
    SectionErrorComponent,
  ],
})
export class LeagueDuesPaymentComponent implements OnInit {
  private log = inject(LoggerService).scoped('LeagueDuesPaymentComponent');
  protected readonly formDialogBody = formDialogBody;
  protected readonly formDialogActions = formDialogActions;
  readonly paypalElement = viewChild.required<ElementRef>('paypal');

  public ref = inject(DynamicDialogRef);
  public config = inject(DynamicDialogConfig);
  private formBuilder = inject(NonNullableFormBuilder);
  private notificationService = inject(NotificationService);
  private paymentsService = inject(PaymentsService);
  private golfersService = inject(GolfersService);
  private seasonsService = inject(SeasonsService);

  /** The active season's year, for the payment records; 0 until the season list loads. */
  year = 0;
  private readonly seasons = this.seasonsService.seasons;

  /** Dues amounts and existing payment records for this season, from PaymentsService. */
  readonly duesAmounts = this.paymentsService.leagueDues;
  readonly duesPaymentInfo = this.paymentsService.leagueDuesPaymentInfo;
  /** Set once this dialog has asked for this season's lists, so a previous dialog's are never used. */
  private readonly requested = signal(false);
  readonly duesAmountsLoaded = computed(() => this.requested() && !!this.duesAmounts.value());
  private readonly paymentInfoLoaded = computed(
    () => this.requested() && !!this.duesPaymentInfo.value(),
  );
  /** The seasons or either list failed to load; payment is blocked until a retry succeeds. */
  readonly loadError = computed(
    () => this.seasons.error() || this.duesAmounts.error() || this.duesPaymentInfo.error(),
  );

  readonly leagueDuesFlight = computed(() => this.duesAmount('Flight Dues'));
  readonly leagueDuesTournamentOnly = computed(() => this.duesAmount('Tournament-Only Dues'));
  private get leagueDuesPaymentInfoList(): LeagueDuesPaymentInfo[] {
    return this.duesPaymentInfo.value() ?? [];
  }

  readonly golferOptions = computed(() => this.golfersService.allGolfers.value() ?? []);
  readonly golferNameOptions = computed(() => this.golferOptions().map((g) => g.name));
  filteredGolferNameOptionsArray: string[][] = [];

  golferPaymentsForm = this.formBuilder.group({
    golferPayments: this.formBuilder.array<GolferPaymentForm>([], {
      validators: uniqueGolfersValidator,
    }),
  });

  typeOptions = ['Flight Dues', 'Tournament-Only Dues'];

  /** Until both lists load, the form shows placeholders and payment is blocked. */
  isLoading(): boolean {
    return !this.duesAmountsLoaded() || !this.paymentInfoLoaded();
  }

  /** Retries whichever list failed. */
  retryLoad(): void {
    retryFailed(this.seasons, this.duesAmounts, this.duesPaymentInfo);
  }

  private duesAmount(type: string): number {
    return this.duesAmounts.value()?.find((dues) => dues.type == type)?.amount ?? 0;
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
    // Dues are for the active season: load its lists once the season list is in.
    effect(() => {
      const season = this.seasonsService.activeSeason();
      if (season) {
        untracked(() => {
          this.year = season.year;
          this.paymentsService.getLeagueDuesList(season.year);
          this.paymentsService.getLeagueDuesPaymentInfoList(season.year);
          this.requested.set(true);
        });
      }
    });
  }

  ngOnInit(): void {
    this.golfersService.getAllGolfers();
    this.seasonsService.getSeasons();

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
              // The dues and payment records are needed to price and record the payment
              if (this.loadError()) {
                this.notificationService.showError(
                  'Payment Error',
                  "Couldn't load dues details. Please retry loading them, then try again.",
                  5000,
                );
                return actions.reject();
              }
              if (this.isLoading()) {
                this.notificationService.showError(
                  'Payment Error',
                  'Still loading dues details, please try again in a moment.',
                  5000,
                );
                return actions.reject();
              }
              if (!this.golferPaymentsForm.valid) {
                this.notificationService.showError(
                  'Payment Error',
                  'Must complete form before submitting payment!',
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

  /** The order the backend creates: each row's golfer and dues type, never an amount. */
  private paymentOrder(): LeagueDuesOrderCreate {
    return {
      kind: 'LEAGUE_DUES',
      year: this.year,
      items: this.getGolferPaymentsArray().controls.map((row) => {
        const { golfer, type } = row.getRawValue();
        return { golfer_id: this.golferId(golfer), type };
      }),
    };
  }

  /** The id of a golfer the form accepted (`checkGolferName` only accepts listed names). */
  private golferId(name: string): number {
    const golfer = this.golferOptions().find((g) => g.name === name);
    if (!golfer) throw new Error(`No golfer named '${name}'`);
    return golfer.id;
  }

  /** The total of the rows' amounts. PayPal shows what the backend charges, the same amounts. */
  getPaymentTotalAmount(): number {
    return this.getGolferPaymentsArray().controls.reduce(
      (total, _, idx) => total + this.rowAmount(idx),
      0,
    );
  }

  /**
   * What row `idx` costs, shown beside it; 0 until a type is chosen. What's left on the golfer's
   * dues record for that type if they have one (flight dues come from signing up), otherwise the
   * season's amount. The backend works out the same when it creates the order.
   */
  rowAmount(idx: number): number {
    const { golfer, type } = this.getGolferPaymentsArray().at(idx)?.getRawValue() ?? {};
    if (type !== 'Flight Dues' && type !== 'Tournament-Only Dues') return 0;
    const golferId = this.golferOptions().find((g) => g.name === golfer)?.id;
    const record = this.leagueDuesPaymentInfoList.find(
      (info) => info.golfer_id === golferId && info.type === type,
    );
    if (record) return record.is_paid ? 0 : Math.max(record.amount_due - record.amount_paid, 0);
    return this.duesAmount(type);
  }

  getGolferPaymentsArray(): FormArray<GolferPaymentForm> {
    return this.golferPaymentsForm.controls.golferPayments;
  }

  /** True if row `idx` repeats a golfer from an earlier row. */
  isDuplicateRow(idx: number): boolean {
    return isDuplicateGolferRow(this.getGolferPaymentsArray(), idx);
  }

  addNewGolferPaymentForm(): void {
    const newGolferPaymentForm: GolferPaymentForm = this.formBuilder.group({
      golfer: ['', [Validators.required, this.checkGolferName.bind(this)]],
      type: ['', [Validators.required]],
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
