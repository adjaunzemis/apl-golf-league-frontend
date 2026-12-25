import { HttpErrorResponse } from '@angular/common/http';
import { WritableSignal } from '@angular/core';
import { DynamicDialogRef } from 'primeng/dynamicdialog';
import { firstValueFrom } from 'rxjs';

import { NotificationService } from 'src/app/notifications/notification.service';
import { Logger } from 'src/app/shared/logger.service';
import { PaymentOrder, PaymentOrderCreate } from 'src/app/shared/payment.model';
import { PaymentsService } from './payments.service';
import { PayPalButtonsConfig, PayPalApproveData, PayPalOnApproveActions } from './paypal.model';

export interface PayPalCheckoutDeps {
  payments: PaymentsService;
  notifications: NotificationService;
  log: Logger;
  ref: DynamicDialogRef;
  /** Set while the backend captures and records the payment; the dialog shows a spinner. */
  recording: WritableSignal<boolean>;
}

/**
 * The PayPal buttons' order callbacks, with the backend doing the work (backend #505): it creates
 * the order with amounts from its records, captures it once the payer approves, and records the
 * payments from PayPal's response. The browser sends golfer ids and types, never amounts.
 *
 * The error interceptor shows each failed request's reason. This adds a notice only where there's
 * more to say: whether the payer was charged, and the order id to give the treasurer.
 */
export class PayPalCheckout {
  /** The backend refused the order; the interceptor has said why, so `onError` adds nothing. */
  private orderRefused = false;

  constructor(
    private readonly deps: PayPalCheckoutDeps,
    private readonly order: () => PaymentOrderCreate,
  ) {}

  readonly createOrder: PayPalButtonsConfig['createOrder'] = async () => {
    this.orderRefused = false;
    try {
      const created = await firstValueFrom(this.deps.payments.createPaypalOrder(this.order()));
      return created.order_id;
    } catch (err) {
      this.orderRefused = true; // nothing was charged
      this.deps.log.error('PayPal order not created', err);
      throw err;
    }
  };

  readonly onApprove = async (
    data: PayPalApproveData,
    actions: PayPalOnApproveActions,
  ): Promise<void> => {
    this.deps.recording.set(true);
    let receipt: PaymentOrder;
    try {
      receipt = await firstValueFrom(this.deps.payments.capturePaypalOrder(data.orderID));
    } catch (err) {
      this.deps.recording.set(false);
      if (err instanceof HttpErrorResponse && err.status === 409) {
        // Nothing was charged, and the interceptor has said why
        this.deps.log.warn(`PayPal order ${data.orderID} not captured`, err);
        if (String(err.error?.detail ?? '').includes('INSTRUMENT_DECLINED')) {
          return actions.restart(); // let the payer choose another way to pay
        }
        return;
      }
      this.reportUnconfirmedPayment(data.orderID, err);
      return;
    }
    this.deps.recording.set(false);

    switch (receipt.status) {
      case 'Recorded':
        this.deps.notifications.showSuccess('Payment Success', 'Payment was successful!', 5000);
        this.deps.ref.close(true);
        break;
      case 'Pending':
        this.deps.notifications.showWarning(
          'Payment Pending',
          `PayPal is still processing your payment. The treasurer records it once PayPal completes it. PayPal order ID ${receipt.order_id}.`,
          30000,
        );
        this.deps.log.warn(`PayPal order ${receipt.order_id} pending`);
        this.deps.ref.close(false);
        break;
      default:
        this.reportUnrecordedPayment(receipt.order_id);
    }
  };

  readonly onError: NonNullable<PayPalButtonsConfig['onError']> = (err) => {
    if (this.orderRefused) {
      this.orderRefused = false;
      return;
    }
    this.deps.notifications.showError(
      'Payment Error',
      'Error processing PayPal payment - please contact treasurer or webmaster!',
      10000,
    );
    this.deps.log.error('PayPal payment failed', err);
  };

  /**
   * PayPal has charged the payer, but it isn't on record. Say so, with the PayPal order id so the
   * treasurer can match it up, and close the dialog (false = not recorded) so the PayPal buttons
   * can't be used to pay a second time.
   */
  private reportUnrecordedPayment(orderId: string): void {
    this.deps.notifications.showError(
      'Payment Not Recorded',
      `Your payment went through PayPal, but we couldn't record it. Please contact the treasurer or webmaster with PayPal order ID ${orderId}.`,
      30000,
    );
    this.deps.log.error(`Payment not recorded (PayPal order ${orderId})`);
    this.deps.ref.close(false);
  }

  /**
   * The capture didn't answer (PayPal or the API failed), so it may or may not have charged the
   * payer. Tell them not to pay again, and close the dialog so they can't start a second payment.
   */
  private reportUnconfirmedPayment(orderId: string, err: unknown): void {
    this.deps.notifications.showError(
      'Payment Not Confirmed',
      `We couldn't confirm your payment. Please don't pay again: check your PayPal account, and contact the treasurer or webmaster with PayPal order ID ${orderId}.`,
      30000,
    );
    this.deps.log.error(`Payment not confirmed (PayPal order ${orderId})`, err);
    this.deps.ref.close(false);
  }
}
