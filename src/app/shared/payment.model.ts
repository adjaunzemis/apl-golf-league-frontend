/** LEAGUE DUES */

export interface LeagueDues {
  id: number;
  year: number;
  type: string;
  amount: number;
}

export interface LeagueDuesPaymentInfo {
  id: number;
  golfer_id: number;
  golfer_name: string;
  year: number;
  type: string;
  amount_due: number;
  amount_paid: number;
  is_paid: boolean;
}

export interface LeagueDuesPaymentData {
  id: number;
  golfer_id: number;
  golfer_name: string;
  golfer_email: string;
  year: number;
  type: string;
  amount_due: number;
  amount_paid: number;
  is_paid: boolean;
  linked_payment_id: number;
  method: string;
  comment: string;
}

/** TOURNAMENT ENTRY FEES */

export interface TournamentEntryFeePaymentInfo {
  id: number;
  golfer_id: number;
  golfer_name: string;
  year: number;
  tournament_id: number;
  type: string;
  amount_due: number;
  amount_paid: number;
  is_paid: boolean;
}

export interface TournamentEntryFeePaymentData {
  id: number;
  golfer_id: number;
  golfer_name: string;
  golfer_email: string;
  year: number;
  tournament_id: number;
  type: string;
  amount_due: number;
  amount_paid: number;
  is_paid: boolean;
  linked_payment_id: number;
  method: string;
  comment: string;
}

/** PAYPAL ORDERS (backend #505): the backend creates and captures them, with its own amounts */

/** `POST /payments/paypal/orders` for league dues: golfers and dues types, never amounts. */
export interface LeagueDuesOrderCreate {
  kind: 'LEAGUE_DUES';
  year: number;
  items: { golfer_id: number; type: string }[];
}

/** `POST /payments/paypal/orders` for entry fees: the fee type comes from each golfer's sign-up. */
export interface TournamentEntryFeeOrderCreate {
  kind: 'TOURNAMENT_ENTRY_FEES';
  tournament_id: number;
  items: { golfer_id: number }[];
}

export type PaymentOrderCreate = LeagueDuesOrderCreate | TournamentEntryFeeOrderCreate;

/** An order's status, as the API labels it. */
export type PaymentOrderStatus =
  'Created' | 'Pending' | 'Recorded' | 'Captured Not Recorded' | 'Failed';

/** The backend's record of a PayPal order; after capture, its receipt. */
export interface PaymentOrder {
  /** PayPal's order id: what the buttons' `createOrder` returns. */
  order_id: string;
  kind: string;
  year: number;
  tournament_id: number | null;
  amount: number;
  currency: string;
  status: PaymentOrderStatus;
  items: { golfer_id: number; description: string; amount: number }[];
  captured_amount: number | null;
  captured_at: string | null;
}
