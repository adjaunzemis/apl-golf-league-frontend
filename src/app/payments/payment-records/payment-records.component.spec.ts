import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';

import { PaymentsService } from '../payments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { TournamentsService } from '../../tournaments/tournaments.service';
import {
  FakeRequestState,
  apiError,
  fakeRequestState,
  fakeSeasonsService,
} from '../../testing/component-testing';
import { PaymentRecordsComponent } from './payment-records.component';
import { PaymentRecord } from './payment-records';

const payment = (id: number, golfer_name: string, over: Partial<PaymentRecord> = {}) =>
  ({
    id,
    golfer_id: id,
    golfer_name,
    golfer_email: `${golfer_name.split(' ')[0].toLowerCase()}@example.com`,
    year: 2026,
    tournament_id: 8,
    type: 'Flight Dues',
    amount_due: 40,
    amount_paid: 0,
    is_paid: false,
    linked_payment_id: 0,
    method: '',
    comment: '',
    ...over,
  }) as PaymentRecord;

describe('PaymentRecordsComponent', () => {
  let dues: FakeRequestState<PaymentRecord[]>;
  let fees: FakeRequestState<PaymentRecord[]>;
  let tournaments: FakeRequestState<object[]>;
  let service: Record<string, ReturnType<typeof vi.fn> | unknown>;
  let getList: ReturnType<typeof vi.fn>;
  let messages: { add: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    dues = fakeRequestState({ loading: false });
    fees = fakeRequestState({ loading: false });
    tournaments = fakeRequestState({ loading: false });
    getList = vi.fn(() => tournaments.start());
    messages = { add: vi.fn() };
    service = {
      leagueDuesPayments: dues.state,
      tournamentEntryFeePayments: fees.state,
      getLeagueDuesPaymentDataList: vi.fn(() => dues.start()),
      getTournamentEntryFeePaymentDataList: vi.fn(() => fees.start()),
      updateLeagueDuesPayment: vi.fn((p: PaymentRecord) => of(p)),
      updateTournamentEntryFeePayment: vi.fn((p: PaymentRecord) => of(p)),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'payment-records', component: PaymentRecordsComponent }]),
        { provide: PaymentsService, useValue: service },
        {
          provide: SeasonsService,
          useValue: fakeSeasonsService([{ year: 2026, is_active: true }]),
        },
        { provide: TournamentsService, useValue: { getList, list: tournaments.state } },
        { provide: MessageService, useValue: messages },
      ],
    });
  });

  const open = async (url: string) => {
    const harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl(url, PaymentRecordsComponent);
    harness.detectChanges();
    return { harness, page, el: harness.routeNativeElement as HTMLElement };
  };

  /** The names of the page's button groups, from their `aria-labelledby`. */
  const groupNames = (root: HTMLElement) =>
    [...root.querySelectorAll('[role="group"]')].map(
      (group) => root.querySelector(`#${group.getAttribute('aria-labelledby')}`)?.textContent,
    );

  it('names the dues / fees picker', async () => {
    const { el } = await open('/payment-records');
    expect(groupNames(el)).toContain('Records');
  });

  it("loads the active season's dues and totals them", async () => {
    const { harness, el } = await open('/payment-records');
    expect(service['getLeagueDuesPaymentDataList']).toHaveBeenCalledWith(2026);
    expect(el.querySelector('[aria-label="Loading payments"]')).not.toBeNull();

    dues.respond([
      payment(1, 'Alex Carter', { is_paid: true, amount_paid: 40 }),
      payment(2, 'Casey Morgan'),
    ]);
    harness.detectChanges();
    expect(el.textContent).toContain('1 of 2');
    expect(el.textContent).toContain('$40');
    expect(el.textContent).toContain('Owes $40');
  });

  it("loads entry fees for the season's latest tournament", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-15T12:00:00'));
    const { harness, el } = await open('/payment-records?type=fees');
    expect(getList).toHaveBeenCalledWith(2026);
    tournaments.respond([
      { id: 7, name: 'Spring Classic', date: new Date('2026-06-06') },
      { id: 9, name: 'Fall Scramble', date: new Date('2026-09-12') },
    ]);
    harness.detectChanges();
    expect(service['getTournamentEntryFeePaymentDataList']).toHaveBeenCalledWith(7);
    fees.respond([payment(3, 'Indigo Shaw', { type: 'Member Fee' })]);
    harness.detectChanges();
    expect(el.textContent).toContain('Spring Classic entry fees');
    expect(el.textContent).toContain('Indigo Shaw');
    vi.useRealTimers();
  });

  it('shows an error with Retry when payments fail to load', async () => {
    const { harness, el } = await open('/payment-records');
    dues.fail();
    harness.detectChanges();
    expect(el.textContent).toContain("Couldn't load payments");
  });

  it('filters by status and search', async () => {
    const { harness, page } = await open('/payment-records');
    dues.respond([payment(1, 'Alex Carter', { is_paid: true }), payment(2, 'Casey Morgan')]);
    harness.detectChanges();
    page.status.set('unpaid');
    expect(page.visible().map((p) => p.golfer_name)).toEqual(['Casey Morgan']);
    page.status.set('all');
    page.search.set('alex');
    expect(page.visible().map((p) => p.golfer_name)).toEqual(['Alex Carter']);
  });

  it('numbers the rows in the sorted order and counts what the filters show (#209)', async () => {
    const { harness, page, el } = await open('/payment-records');
    dues.respond([
      payment(1, 'Casey Morgan'),
      payment(2, 'Alex Carter', { is_paid: true }),
      payment(3, 'Blair Nguyen'),
    ]);
    harness.detectChanges();
    expect(page.listTitle()).toBe('League dues (3)');
    const rows = [...el.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')].slice(0, 2).map((td) => td.textContent?.trim()),
    );
    expect(rows).toEqual([
      ['1', 'Alex Carter'],
      ['2', 'Blair Nguyen'],
      ['3', 'Casey Morgan'],
    ]);

    page.status.set('unpaid');
    harness.detectChanges();
    expect(page.listTitle()).toBe('League dues (2 of 3)');
    expect(
      [...el.querySelectorAll('tbody tr td:first-child')].map((td) => td.textContent?.trim()),
    ).toEqual(['1', '2']);
  });

  it('saves an edit, updates the row and closes the dialog', async () => {
    const { harness, page, el } = await open('/payment-records');
    dues.respond([payment(2, 'Casey Morgan')]);
    harness.detectChanges();
    page.editing.set(page.payments()![0]);
    harness.detectChanges();

    page.save({ ...page.payments()![0], is_paid: true, amount_paid: 40, method: 'Cash Or Check' });
    harness.detectChanges();
    expect(service['updateLeagueDuesPayment']).toHaveBeenCalledWith(
      expect.objectContaining({ id: 2, is_paid: true, method: 'Cash Or Check' }),
    );
    expect(page.editing()).toBeNull();
    expect(page.payments()![0].is_paid).toBe(true);
    expect(el.textContent).toContain('1 of 1');
  });

  it('keeps the dialog open when a save fails, leaving the error to the interceptor', async () => {
    (service['updateLeagueDuesPayment'] as ReturnType<typeof vi.fn>).mockReturnValue(
      throwError(() => apiError('Bad request', 400)),
    );
    const { harness, page } = await open('/payment-records');
    dues.respond([payment(2, 'Casey Morgan')]);
    harness.detectChanges();
    page.editing.set(page.payments()![0]);
    page.save({ ...page.payments()![0], is_paid: true });
    expect(page.editing()).not.toBeNull();
    expect(page.saving()).toBe(false);
    expect(page.payments()![0].is_paid).toBe(false);
    expect(messages.add).not.toHaveBeenCalled();
  });

  it('counts who the reminder reaches and who has no email', async () => {
    const { harness, page } = await open('/payment-records');
    dues.respond([
      payment(1, 'Alex Carter'),
      payment(2, 'Avery Stone', { golfer_email: '' }),
      payment(3, 'Harper Kim', { method: 'Exempt' }),
    ]);
    harness.detectChanges();
    expect(page.unpaid().withEmail.map((p) => p.golfer_name)).toEqual(['Alex Carter']);
    expect(page.unpaid().withoutEmail.map((p) => p.golfer_name)).toEqual(['Avery Stone']);
  });
});
