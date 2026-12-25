/**
 * Minimal types for the parts of the PayPal JavaScript SDK (Buttons) that the payment dialogs use.
 * `PayPalSdkService` loads the SDK, with the client id from the API, and it exposes a global `paypal`.
 * Reference: https://developer.paypal.com/sdk/js/reference/
 */

export interface PayPalPurchaseUnit {
  description?: string;
  amount: {
    currency_code: string;
    /** Decimal amount as a string, e.g. "25.00". */
    value: string;
  };
}

/** The order returned by `actions.order.capture()`; only the fields we read are typed. */
export interface PayPalCapturedOrder {
  id: string;
  status: string;
  update_time: string;
  payer?: {
    name?: { given_name?: string; surname?: string };
    email_address?: string;
  };
  purchase_units: PayPalPurchaseUnit[];
}

export interface PayPalOnClickActions {
  resolve(): Promise<void>;
  reject(): Promise<void>;
}

export interface PayPalCreateOrderActions {
  order: {
    create(order: {
      purchase_units: {
        description: string;
        amount: { currency_code: string; value: string | number };
      }[];
    }): Promise<string>;
  };
}

export interface PayPalOnApproveActions {
  order: { capture(): Promise<PayPalCapturedOrder> };
}

export interface PayPalButtonsConfig {
  onClick?(data: unknown, actions: PayPalOnClickActions): Promise<void> | void;
  createOrder(data: unknown, actions: PayPalCreateOrderActions): Promise<string>;
  onApprove(data: unknown, actions: PayPalOnApproveActions): Promise<void>;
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
