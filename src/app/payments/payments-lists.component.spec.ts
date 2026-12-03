import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChangeDetectorRef, Type } from '@angular/core';
import { MessageService } from 'primeng/api';
import { Subject, of } from 'rxjs';

import { LeagueDuesPaymentsListComponent } from './league-dues-payments-list/league-dues-payments-list.component';
import { TournamentEntryFeePaymentsListComponent } from './tournament-entry-fee-payments-list/tournament-entry-fee-payments-list.component';
import { PaymentsService } from './payments.service';
import { SeasonsService } from '../seasons/seasons.service';
import { TournamentsService } from '../tournaments/tournaments.service';

/**
 * Rendering tests for the Treasury payment tables. These broke silently once (#287): PrimeNG 22
 * ignores legacy `pTemplate="..."` templates, so the tables had data but rendered nothing. These
 * tests check that the caption, header, rows, empty message and cell editors actually render.
 */
describe.each([
  {
    name: 'LeagueDuesPaymentsListComponent',
    component: LeagueDuesPaymentsListComponent as Type<unknown>,
    listener: 'getLeagueDuesPaymentDataListUpdateListener',
    emptyText: 'No payments found for the selected season',
  },
  {
    name: 'TournamentEntryFeePaymentsListComponent',
    component: TournamentEntryFeePaymentsListComponent as Type<unknown>,
    listener: 'getTournamentEntryFeePaymentDataListUpdateListener',
    emptyText: 'Select a tournament to view payments',
  },
])('$name table rendering (#287)', ({ component, listener, emptyText }) => {
  let fixture: ComponentFixture<unknown>;
  let el: HTMLElement;
  let payments$: Subject<object[]>;

  const payment = (id: number, golfer_name: string) => ({
    id,
    golfer_id: id,
    golfer_name,
    golfer_email: `${golfer_name.toLowerCase()}@example.com`,
    year: 2027,
    tournament_id: 8,
    type: 'Flight Dues',
    amount_due: 50,
    amount_paid: 0,
    is_paid: false,
    linked_payment_id: 0,
    method: 'Paypal',
    comment: '',
  });

  beforeEach(() => {
    payments$ = new Subject();
    const season = { year: 2027, is_active: true };

    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        {
          provide: PaymentsService,
          useValue: {
            [listener]: () => payments$,
            getLeagueDuesPaymentDataList: vi.fn(),
            getTournamentEntryFeePaymentDataList: vi.fn(),
          },
        },
        {
          provide: SeasonsService,
          useValue: { getSeasons: () => of([season]), getActiveSeason: () => of(season) },
        },
        {
          provide: TournamentsService,
          useValue: { getList: vi.fn(), getListUpdateListener: () => new Subject() },
        },
        { provide: MessageService, useValue: { add: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(component);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const show = (payments: object[]) => {
    payments$.next(payments);
    fixture.detectChanges();
  };

  const bodyRows = () => Array.from(el.querySelectorAll('tbody tr'));

  it('renders the search box and column headers', () => {
    show([payment(1, 'Alice')]);
    expect(el.querySelector('input[placeholder="Search..."]')).not.toBeNull();
    const headers = Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent);
    expect(headers.join(' ')).toContain('Golfer');
    expect(headers.join(' ')).toContain('Amount Due');
  });

  it('renders a row for each payment, with its formatted amounts', () => {
    show([payment(1, 'Alice'), payment(2, 'Bob')]);
    const rows = bodyRows();
    expect(rows.length).toBe(2);
    expect(rows[0].textContent).toContain('Alice');
    expect(rows[0].textContent).toContain('$50.00');
    expect(rows[1].textContent).toContain('Bob');
  });

  it('renders the empty message when there are no payments', () => {
    show([]);
    expect(bodyRows().length).toBe(1);
    expect(bodyRows()[0].textContent).toContain(emptyText);
  });

  describe('loading (#283)', () => {
    type ListState = { isLoading: boolean; selectedTournament?: unknown };
    const setLoading = () => {
      const list = fixture.componentInstance as ListState;
      list.isLoading = true;
      if ('selectedTournament' in list) list.selectedTournament = { id: 8 };
      fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
      fixture.detectChanges();
    };

    it('shows skeleton rows under the real headers on the first load', () => {
      show([]);
      setLoading();
      expect(el.querySelector('[aria-busy="true"][aria-label="Loading payments"]')).not.toBeNull();
      expect(el.textContent).not.toContain(emptyText);
      expect(el.querySelector('input[placeholder="Search..."]')).not.toBeNull();
      expect(el.querySelector('.p-datatable-mask')).toBeNull();
    });

    it('keeps the rows and shows the overlay on a refresh', () => {
      show([payment(1, 'Alice')]);
      setLoading();
      expect(bodyRows()[0].textContent).toContain('Alice');
      expect(el.querySelector('.p-datatable-mask')).not.toBeNull();
      expect(el.querySelector('[aria-label="Loading payments"]')).toBeNull();
    });
  });

  it('opens cell editors when a row is edited', () => {
    show([payment(1, 'Alice')]);
    expect(el.querySelector('tbody p-inputnumber')).toBeNull();

    const edit = el.querySelector<HTMLButtonElement>('tbody button[aria-label="Edit"]');
    expect(edit).not.toBeNull();
    edit!.click();
    fixture.detectChanges();

    expect(el.querySelectorAll('tbody p-inputnumber').length).toBeGreaterThan(0);
    expect(el.querySelector('tbody button[aria-label="Save"]')).not.toBeNull();
  });
});
