/**
 * Minimal types for the parts of the PayPal JavaScript SDK (Buttons) that the payment dialogs use.
 * `PayPalSdkService` loads the SDK, with the client id from the API, and it exposes a global `paypal`.
 * The backend creates and captures the orders (backend #505), so the buttons never use PayPal's
 * client-side `actions.order.create()` or `capture()`.
 * Reference: https://developer.paypal.com/sdk/js/reference/
 */

export interface PayPalOnClickActions {
  resolve(): Promise<void>;
  reject(): Promise<void>;
}

/** What `onApprove` gets: the order the payer approved. */
export interface PayPalApproveData {
  orderID: string;
}

export interface PayPalOnApproveActions {
  /** Reopens PayPal's window, e.g. so the payer can choose another way to pay. */
  restart(): Promise<void>;
}

export interface PayPalButtonsConfig {
  onClick?(data: unknown, actions: PayPalOnClickActions): Promise<void> | void;
  /** Resolves with the order id; here, one the backend created. */
  createOrder(): Promise<string>;
  onApprove(data: PayPalApproveData, actions: PayPalOnApproveActions): Promise<void>;
  onCancel?(data: unknown): void;
  onError?(err: unknown): void;
}

export interface PayPalNamespace {
  Buttons(config: PayPalButtonsConfig): { render(container: HTMLElement | string): Promise<void> };
}

/** `GET /payments/paypal/config`: what loading the SDK needs, for this API's PayPal app. */
export interface PayPalConfig {
  client_id: string;
  environment: 'sandbox' | 'live';
  currency: string;
}
