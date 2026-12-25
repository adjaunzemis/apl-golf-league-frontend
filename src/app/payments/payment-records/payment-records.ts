import { LeagueDuesPaymentData, TournamentEntryFeePaymentData } from '../../shared/payment.model';
import { TournamentInfo } from '../../shared/tournament.model';

/**
 * What the payment records page (#413) shows for league dues and tournament entry fees alike:
 * totals, filters, who still owes, and the reminder email.
 */

export type PaymentKind = 'dues' | 'fees';

/** A row of either list; the page edits only the fields they share. */
export type PaymentRecord = LeagueDuesPaymentData | TournamentEntryFeePaymentData;

export type StatusFilter = 'all' | 'paid' | 'unpaid';

/** `?type=` of the page, league dues unless it says fees. */
export function paymentKind(type: unknown): PaymentKind {
  return type === 'fees' ? 'fees' : 'dues';
}

export const PAYMENT_KINDS: { label: string; value: PaymentKind }[] = [
  { label: 'League dues', value: 'dues' },
  { label: 'Entry fees', value: 'fees' },
];

export const STATUS_FILTERS: { label: string; value: StatusFilter }[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Paid', value: 'paid' },
  { label: 'Unpaid', value: 'unpaid' },
];

/** The methods the API accepts. */
export const PAYMENT_METHODS = ['Paypal', 'Cash Or Check', 'Exempt', 'Linked'] as const;

export function isExempt(payment: PaymentRecord): boolean {
  return payment.method?.toLowerCase() === 'exempt';
}

/** What an unpaid golfer still owes; nothing once paid. */
export function amountOwed(payment: PaymentRecord): number {
  return payment.is_paid ? 0 : Math.max((payment.amount_due ?? 0) - (payment.amount_paid ?? 0), 0);
}

export interface PaymentTotals {
  paid: number;
  count: number;
  outstanding: number;
}

/** "126 of 148" paid and the dollars still owed, for the page header. */
export function paymentTotals(payments: PaymentRecord[]): PaymentTotals {
  return {
    paid: payments.filter((p) => p.is_paid).length,
    count: payments.length,
    outstanding: payments.reduce((sum, p) => sum + amountOwed(p), 0),
  };
}

/** The rows matching the status filter and the search, on name, type, method and comment. */
export function filterPayments<T extends PaymentRecord>(
  payments: T[],
  search: string,
  status: StatusFilter,
): T[] {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return payments.filter((p) => {
    if (status === 'paid' && !p.is_paid) return false;
    if (status === 'unpaid' && p.is_paid) return false;
    const text = [p.golfer_name, p.type, p.method, p.comment].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export interface UnpaidGolfers {
  withEmail: PaymentRecord[];
  withoutEmail: PaymentRecord[];
}

/** The golfers a reminder goes to: unpaid and not exempt, split by whether they have an email. */
export function unpaidGolfers(payments: PaymentRecord[]): UnpaidGolfers {
  const unpaid = payments.filter((p) => !p.is_paid && !isExempt(p));
  return {
    withEmail: unpaid.filter((p) => p.golfer_email),
    withoutEmail: unpaid.filter((p) => !p.golfer_email),
  };
}

/** A `mailto:` link with every unpaid golfer in BCC, so they don't see each other's addresses. */
export function reminderEmail(kind: PaymentKind, label: string, golfers: PaymentRecord[]): string {
  const emails = golfers.map((p) => p.golfer_email).join(',');
  const subject = kind === 'dues' ? 'APL Golf League Dues' : `APL Tournament Entry Fee: ${label}`;
  const body =
    kind === 'dues'
      ? `Friendly reminder that your league dues for the ${label} season are still outstanding.`
      : `Friendly reminder that your entry fee for the ${label} tournament is still outstanding.`;
  return `mailto:?bcc=${emails}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * The tournament to show first: the latest one played by `now`, whose fees are being collected,
 * or the first one of the season if none has been played yet.
 */
export function defaultTournament(
  tournaments: TournamentInfo[],
  now: Date,
): TournamentInfo | undefined {
  const byDate = [...tournaments].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
  const played = byDate.filter((t) => new Date(t.date).getTime() <= now.getTime());
  return played.at(-1) ?? byDate[0];
}
