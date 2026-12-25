import {
  PayPalApproveData,
  PayPalButtonsConfig,
  PayPalNamespace,
} from 'src/app/payments/paypal.model';
import { PaymentOrder, PaymentOrderStatus } from 'src/app/shared/payment.model';
import { PayPalSdkService } from 'src/app/payments/paypal-sdk.service';

/**
 * Installs a fake global `paypal` SDK whose `Buttons()` records its config, so a test can call the
 * button callbacks (onClick, createOrder, onApprove, ...) directly. Call `uninstall()` in afterEach.
 *
 * Add `sdkProvider` to the TestBed providers: it stands in for `PayPalSdkService` and resolves
 * with the fake. The dialogs render their buttons once it resolves, so await `rendered()` first.
 */
export function installFakePayPal(): {
  config: () => PayPalButtonsConfig;
  render: ReturnType<typeof vi.fn>;
  uninstall: () => void;
  sdkProvider: { provide: typeof PayPalSdkService; useValue: { load: ReturnType<typeof vi.fn> } };
  rendered: () => Promise<void>;
} {
  let config: PayPalButtonsConfig | undefined;
  const render = vi.fn(() => Promise.resolve());
  const fake: PayPalNamespace = {
    Buttons: (c) => {
      config = c;
      return { render };
    },
  };
  (globalThis as { paypal?: PayPalNamespace }).paypal = fake;
  const load = vi.fn(() => Promise.resolve(fake));
  return {
    config: () => {
      if (!config) throw new Error('paypal.Buttons() was not called');
      return config;
    },
    render,
    uninstall: () => delete (globalThis as { paypal?: PayPalNamespace }).paypal,
    sdkProvider: { provide: PayPalSdkService, useValue: { load } },
    rendered: () => vi.waitFor(() => expect(render).toHaveBeenCalled()),
  };
}

/** Button-click actions whose resolve/reject are spies. */
export function clickActions() {
  return { resolve: vi.fn(() => Promise.resolve()), reject: vi.fn(() => Promise.resolve()) };
}

/** What PayPal passes `onApprove`: the order the payer approved. */
export function approveData(orderID = 'ORDER-1'): PayPalApproveData {
  return { orderID };
}

/** onApprove actions whose restart() is a spy. */
export function approveActions() {
  return { restart: vi.fn(() => Promise.resolve()) };
}

/** The backend's receipt for an order, e.g. after capture. */
export function paymentOrder(
  status: PaymentOrderStatus = 'Recorded',
  fields: Partial<PaymentOrder> = {},
): PaymentOrder {
  return {
    order_id: 'ORDER-1',
    kind: 'League Dues',
    year: 2027,
    tournament_id: null,
    amount: 50,
    currency: 'USD',
    status,
    items: [],
    captured_amount: status === 'Created' ? null : 50,
    captured_at: status === 'Created' ? null : '2027-01-01T00:00:00Z',
    ...fields,
  };
}
