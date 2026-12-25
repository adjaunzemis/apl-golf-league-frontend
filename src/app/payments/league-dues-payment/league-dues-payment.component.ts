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
import { finalize } from 'rxjs';

import { NotificationService } from 'src/app/notifications/notification.service';
import { PaymentsService } from '../payments.service';
import {
  LeagueDuesPaymentInfo,
  LeagueDuesPaypalTransaction,
  LeagueDuesPaypalTransactionItem,
} from '../../shared/payment.model';
import { GolfersService } from '../../golfers/golfers.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { retryFailed } from 'src/app/shared/request-state';
import { PayPalSdkService } from '../paypal-sdk.service';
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

              // Check for completed status
              if (order.status !== 'COMPLETED') {
                this.notificationService.showError(
                  'Payment Error',
                  "ERROR: Payment was not 'COMPLETED' - please contact treasurer or webmaster!",
                  10000,
                );
                return; // leave dialog box open
              }

              // Capture payment details in backend
              try {
                const transactionItems: LeagueDuesPaypalTransactionItem[] = [];
                for (const golferPaymentForm of this.getGolferPaymentsArray().controls) {
                  const { golfer: golferName, type: typeName } = golferPaymentForm.getRawValue();

                  let golferPaymentInfoMatched = false;
                  for (const paymentInfo of this.leagueDuesPaymentInfoList) {
                    if (
                      paymentInfo.golfer_name.toLowerCase() === golferName.toLowerCase() &&
                      paymentInfo.type.toLowerCase() === typeName.toLowerCase()
                    ) {
                      golferPaymentInfoMatched = true;

                      transactionItems.push({
                        id: paymentInfo.id,
                        golfer_id: paymentInfo.golfer_id,
                        type: paymentInfo.type,
                      });

                      break;
                    }
                  }

                  if (!golferPaymentInfoMatched) {
                    // Create new payment item (omit payment id)
                    let paymentGolferId = -1;
                    for (const golfer of this.golferOptions()) {
                      if (golfer.name.toLowerCase() === golferName.toLowerCase()) {
                        paymentGolferId = golfer.id;
                      }
                    }
                    if (paymentGolferId === -1) {
                      this.log.error(
                        `Unable to match golfer option for '${golferName}' - omitting from transaction!`,
                      );
                    } else {
                      transactionItems.push({
                        golfer_id: paymentGolferId,
                        type: typeName,
                      });
                    }
                  }
                }

                const payerGivenName = order.payer?.name?.given_name
                  ? order.payer.name.given_name
                  : '';
                const payerSurname = order.payer?.name?.surname ? order.payer.name.surname : '';
                const payerEmail = order.payer?.email_address ? order.payer.email_address : '';

                const transaction: LeagueDuesPaypalTransaction = {
                  year: this.year,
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
                  .postLeagueDuesPaypalTransaction(transaction)
                  .pipe(finalize(() => this.recordingPayment.set(false)))
                  .subscribe({
                    next: () => {
                      this.notificationService.showSuccess(
                        'Payment Success',
                        'Payment was successful!',
                        5000,
                      );
                      this.ref.close(true); // true to indicate payment was successful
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
    const description = `APL Golf League Dues (${this.year}), ${this.getGolferPaymentsArray().controls.length} ${this.getGolferPaymentsArray().controls.length > 1 ? 'golfers' : 'golfer'}`;
    return description;
  }

  getPaymentTotalAmount(): number {
    let total = 0;
    for (const golferPaymentForm of this.getGolferPaymentsArray().controls) {
      if (golferPaymentForm.get('type')?.value === 'Flight Dues') {
        total += this.leagueDuesFlight();
      } else if (golferPaymentForm.get('type')?.value === 'Tournament-Only Dues') {
        total += this.leagueDuesTournamentOnly();
      }
    }
    return total;
  }

  /** What row `idx` costs, by its dues type, shown beside it; 0 until a type is chosen. */
  rowAmount(idx: number): number {
    const type = this.getGolferPaymentsArray().at(idx)?.get('type')?.value;
    return type === 'Flight Dues' || type === 'Tournament-Only Dues' ? this.duesAmount(type) : 0;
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
