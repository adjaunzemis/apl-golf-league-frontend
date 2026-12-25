import { TournamentInfo } from '../../shared/tournament.model';
import {
  PaymentRecord,
  amountOwed,
  defaultTournament,
  filterPayments,
  paymentKind,
  paymentTotals,
  reminderEmail,
  unpaidGolfers,
} from './payment-records';

const payment = (over: Partial<PaymentRecord> = {}): PaymentRecord =>
  ({
    id: 1,
    golfer_id: 1,
    golfer_name: 'Alex Carter',
    golfer_email: 'alex@example.com',
    year: 2026,
    type: 'Flight Dues',
    amount_due: 40,
    amount_paid: 0,
    is_paid: false,
    linked_payment_id: 0,
    method: '',
    comment: '',
    ...over,
  }) as PaymentRecord;

describe('payment records', () => {
  it('reads the type from the URL, league dues by default', () => {
    expect(paymentKind('fees')).toBe('fees');
    expect(paymentKind('dues')).toBe('dues');
    expect(paymentKind(undefined)).toBe('dues');
  });

  it('totals who has paid and what is still owed', () => {
    const totals = paymentTotals([
      payment({ is_paid: true, amount_paid: 40 }),
      payment({ amount_paid: 15 }),
      payment({ amount_due: 20 }),
      payment({ is_paid: true, amount_due: 0, method: 'Exempt' }),
    ]);
    expect(totals).toEqual({ paid: 2, count: 4, outstanding: 45 });
  });

  it('owes nothing once paid, and never less than nothing', () => {
    expect(amountOwed(payment({ is_paid: true }))).toBe(0);
    expect(amountOwed(payment({ amount_paid: 50 }))).toBe(0);
    expect(amountOwed(payment({ amount_paid: 10 }))).toBe(30);
  });

  it('filters by status and searches every word across the row', () => {
    const rows = [
      payment({ id: 1, golfer_name: 'Alex Carter', is_paid: true, method: 'Paypal' }),
      payment({ id: 2, golfer_name: 'Casey Morgan', comment: 'Check 1042' }),
      payment({ id: 3, golfer_name: 'Avery Stone', type: 'Tournament-Only Dues' }),
    ];
    expect(filterPayments(rows, '', 'unpaid').map((p) => p.id)).toEqual([2, 3]);
    expect(filterPayments(rows, 'check', 'all').map((p) => p.id)).toEqual([2]);
    expect(filterPayments(rows, 'tournament stone', 'all').map((p) => p.id)).toEqual([3]);
    expect(filterPayments(rows, 'paypal', 'unpaid')).toEqual([]);
  });

  it('reminds unpaid golfers who are not exempt, and says who has no email', () => {
    const { withEmail, withoutEmail } = unpaidGolfers([
      payment({ id: 1 }),
      payment({ id: 2, golfer_email: '' }),
      payment({ id: 3, method: 'Exempt' }),
      payment({ id: 4, is_paid: true }),
    ]);
    expect(withEmail.map((p) => p.id)).toEqual([1]);
    expect(withoutEmail.map((p) => p.id)).toEqual([2]);
  });

  it('puts every address in BCC', () => {
    const link = reminderEmail('fees', 'Spring Classic', [
      payment({ golfer_email: 'a@example.com' }),
      payment({ golfer_email: 'b@example.com' }),
    ]);
    expect(link).toMatch(/^mailto:\?bcc=a@example\.com,b@example\.com&subject=/);
    expect(decodeURIComponent(link)).toContain('APL Tournament Entry Fee: Spring Classic');
  });

  it('starts on the latest tournament played, or the first if none has been', () => {
    const t = (id: number, date: string) => ({ id, date: new Date(date) }) as TournamentInfo;
    const list = [t(2, '2026-06-06'), t(1, '2026-05-02'), t(3, '2026-08-01')];
    expect(defaultTournament(list, new Date('2026-06-15'))?.id).toBe(2);
    expect(defaultTournament(list, new Date('2026-04-01'))?.id).toBe(1);
    expect(defaultTournament([], new Date())).toBeUndefined();
  });
});
