import { signal } from '@angular/core';
import { DynamicDialogRef } from 'primeng/dynamicdialog';
import { Subject, of, throwError } from 'rxjs';

import { PayPalCheckout } from './paypal-checkout';
import { PaymentsService } from './payments.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { Logger } from 'src/app/shared/logger.service';
import { PaymentOrder, PaymentOrderCreate } from 'src/app/shared/payment.model';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';
import { approveActions, approveData, paymentOrder } from 'src/app/testing/paypal-testing';

describe('PayPalCheckout', () => {
  const ORDER: PaymentOrderCreate = {
    kind: 'LEAGUE_DUES',
    year: 2027,
    items: [{ golfer_id: 1, type: 'Flight Dues' }],
  };

  let payments: {
    createPaypalOrder: ReturnType<typeof vi.fn>;
    capturePaypalOrder: ReturnType<typeof vi.fn>;
  };
  let notifications: ReturnType<typeof mockNotificationService>;
  let ref: { close: ReturnType<typeof vi.fn> };
  let log: { error: ReturnType<typeof vi.fn>; warn: ReturnType<typeof vi.fn> };
  let recording: ReturnType<typeof signal<boolean>>;
  let checkout: PayPalCheckout;

  beforeEach(() => {
    payments = {
      createPaypalOrder: vi.fn(() => of(paymentOrder('Created'))),
      capturePaypalOrder: vi.fn(() => of(paymentOrder('Recorded'))),
    };
    notifications = mockNotificationService();
    ref = { close: vi.fn() };
    log = { error: vi.fn(), warn: vi.fn() };
    recording = signal(false);
    checkout = new PayPalCheckout(
      {
        payments: payments as unknown as PaymentsService,
        notifications: notifications as unknown as NotificationService,
        log: log as unknown as Logger,
        ref: ref as unknown as DynamicDialogRef,
        recording,
      },
      () => ORDER,
    );
  });

  describe('createOrder', () => {
    it('asks the backend to create the order and returns its PayPal order id', async () => {
      payments.createPaypalOrder.mockReturnValue(
        of(paymentOrder('Created', { order_id: 'PAYPAL-7' })),
      );

      await expect(checkout.createOrder()).resolves.toBe('PAYPAL-7');
      expect(payments.createPaypalOrder).toHaveBeenCalledWith(ORDER);
    });

    it("rejects when the backend refuses, and onError doesn't add a second message", async () => {
      payments.createPaypalOrder.mockReturnValue(
        throwError(() => apiError("Alice's flight dues for 2027 are already paid", 409)),
      );

      await expect(checkout.createOrder()).rejects.toBeTruthy();
      checkout.onError(new Error('createOrder failed')); // PayPal's SDK calls it next

      // The error interceptor has already shown the reason
      expect(notifications.showError).not.toHaveBeenCalled();
    });
  });

  describe('onApprove', () => {
    it('captures the approved order, and closes once it is recorded', async () => {
      await checkout.onApprove(approveData('PAYPAL-7'), approveActions());

      expect(payments.capturePaypalOrder).toHaveBeenCalledWith('PAYPAL-7');
      expect(notifications.showSuccess).toHaveBeenCalledWith(
        'Payment Success',
        'Payment was successful!',
        5000,
      );
      expect(ref.close).toHaveBeenCalledWith(true);
      expect(recording()).toBe(false);
    });

    it('shows that it is recording until the capture answers', async () => {
      const capture$ = new Subject<PaymentOrder>();
      payments.capturePaypalOrder.mockReturnValue(capture$);

      const approved = checkout.onApprove(approveData(), approveActions());
      expect(recording()).toBe(true);
      expect(ref.close).not.toHaveBeenCalled();

      capture$.next(paymentOrder('Recorded'));
      capture$.complete();
      await approved;
      expect(recording()).toBe(false);
      expect(ref.close).toHaveBeenCalledWith(true);
    });

    it('reports a payment PayPal took that the backend could not record', async () => {
      payments.capturePaypalOrder.mockReturnValue(
        of(paymentOrder('Captured Not Recorded', { order_id: 'PAYPAL-42' })),
      );

      await checkout.onApprove(approveData('PAYPAL-42'), approveActions());

      expect(notifications.showSuccess).not.toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Not Recorded',
        expect.stringContaining('PAYPAL-42'),
        30000,
      );
      expect(ref.close).toHaveBeenCalledWith(false);
    });

    it('says a pending payment is still processing', async () => {
      payments.capturePaypalOrder.mockReturnValue(
        of(paymentOrder('Pending', { order_id: 'PAYPAL-9' })),
      );

      await checkout.onApprove(approveData('PAYPAL-9'), approveActions());

      expect(notifications.showWarning).toHaveBeenCalledWith(
        'Payment Pending',
        expect.stringContaining('PAYPAL-9'),
        30000,
      );
      expect(notifications.showSuccess).not.toHaveBeenCalled();
      expect(ref.close).toHaveBeenCalledWith(false);
    });

    it('keeps the dialog open when nothing was charged (409)', async () => {
      payments.capturePaypalOrder.mockReturnValue(
        throwError(() =>
          apiError("Alice's flight dues for 2027 are already paid. Nothing was charged.", 409),
        ),
      );
      const actions = approveActions();

      await checkout.onApprove(approveData(), actions);

      // The interceptor has shown the reason; nothing to add
      expect(notifications.showError).not.toHaveBeenCalled();
      expect(ref.close).not.toHaveBeenCalled();
      expect(actions.restart).not.toHaveBeenCalled();
      expect(recording()).toBe(false);
    });

    it('restarts PayPal when the payment method was declined', async () => {
      payments.capturePaypalOrder.mockReturnValue(
        throwError(() =>
          apiError('PayPal declined the payment method (INSTRUMENT_DECLINED). Choose…', 409),
        ),
      );
      const actions = approveActions();

      await checkout.onApprove(approveData(), actions);

      expect(actions.restart).toHaveBeenCalled();
      expect(ref.close).not.toHaveBeenCalled();
    });

    it.each([
      ['PayPal failed', 502],
      ['the API failed', 500],
      ['there was no answer', 0],
    ])('tells the payer not to pay again when %s', async (_, status) => {
      payments.capturePaypalOrder.mockReturnValue(throwError(() => apiError('failed', status)));

      await checkout.onApprove(approveData('PAYPAL-5'), approveActions());

      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Not Confirmed',
        expect.stringMatching(/don't pay again.*PAYPAL-5/),
        30000,
      );
      expect(ref.close).toHaveBeenCalledWith(false);
      expect(recording()).toBe(false);
    });
  });

  describe('onError', () => {
    it('reports a PayPal error', () => {
      checkout.onError(new Error('popup blocked'));

      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Error',
        expect.stringContaining('Error processing PayPal payment'),
        10000,
      );
      expect(log.error).toHaveBeenCalled();
    });

    it('reports PayPal errors again after a refused order', async () => {
      payments.createPaypalOrder.mockReturnValue(throwError(() => apiError('refused', 400)));
      await expect(checkout.createOrder()).rejects.toBeTruthy();
      checkout.onError(new Error('createOrder failed'));

      checkout.onError(new Error('later failure'));

      expect(notifications.showError).toHaveBeenCalledTimes(1);
    });
  });
});
