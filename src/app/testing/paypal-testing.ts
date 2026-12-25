import {
  PayPalButtonsConfig,
  PayPalCapturedOrder,
  PayPalNamespace,
} from 'src/app/payments/paypal.model';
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

/** createOrder actions that capture the order the component asks PayPal to create. */
export function createOrderActions() {
  const create = vi.fn<(order: unknown) => Promise<string>>(() => Promise.resolve('ORDER-1'));
  return { order: { create } };
}

/** onApprove actions whose capture() resolves to `order`. */
export function approveActions(order: Partial<PayPalCapturedOrder>) {
  const full: PayPalCapturedOrder = {
    id: 'PAYPAL-1',
    status: 'COMPLETED',
    update_time: '2027-01-01T00:00:00Z',
    payer: { name: { given_name: 'Pat', surname: 'Payer' }, email_address: 'pat@example.com' },
    purchase_units: [{ description: 'desc', amount: { currency_code: 'USD', value: '0' } }],
    ...order,
  };
  return { order: { capture: vi.fn(() => Promise.resolve(full)) } };
}
