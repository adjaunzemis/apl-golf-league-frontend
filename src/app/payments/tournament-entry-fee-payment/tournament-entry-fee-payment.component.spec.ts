import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

import { TournamentEntryFeePaymentComponent } from './tournament-entry-fee-payment.component';
import { PaymentsService } from '../payments.service';
import { GolfersService } from '../../golfers/golfers.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { TournamentEntryFeePaymentInfo } from '../../shared/payment.model';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import {
  FakeRequestState,
  apiError,
  fakeRequestState,
  mockNotificationService,
  fakeSeasonsService,
} from 'src/app/testing/component-testing';
import {
  approveActions,
  clickActions,
  createOrderActions,
  installFakePayPal,
} from 'src/app/testing/paypal-testing';

describe('TournamentEntryFeePaymentComponent', () => {
  let fixture: ComponentFixture<TournamentEntryFeePaymentComponent>;
  let component: TournamentEntryFeePaymentComponent;
  let paypal: ReturnType<typeof installFakePayPal>;
  let golfers: FakeRequestState<Golfer[]>;
  let tournaments: FakeRequestState<TournamentInfo[]>;
  let paymentInfo: FakeRequestState<TournamentEntryFeePaymentInfo[]>;
  let paymentsService: Record<string, ReturnType<typeof vi.fn>>;
  let tournamentsService: Record<string, ReturnType<typeof vi.fn>>;
  let dialogRef: { close: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  const scramble = {
    id: 8,
    name: 'Spring Scramble',
    members_entry_fee: 40,
    non_members_entry_fee: 60,
  } as TournamentInfo;

  beforeEach(async () => {
    paypal = installFakePayPal();
    golfers = fakeRequestState();
    tournaments = fakeRequestState({ loading: false });
    paymentInfo = fakeRequestState({ loading: false });
    paymentsService = {
      getTournamentEntryFeePaymentInfoList: vi.fn(() => paymentInfo.start()),
      postTournamentEntryFeePaypalTransaction: vi.fn(() => of({})),
    };
    tournamentsService = {
      getList: vi.fn(() => tournaments.start()),
    };
    dialogRef = { close: vi.fn() };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [TournamentEntryFeePaymentComponent],
      providers: [
        {
          provide: PaymentsService,
          useValue: { ...paymentsService, tournamentEntryFeePaymentInfo: paymentInfo.state },
        },
        {
          provide: TournamentsService,
          useValue: { ...tournamentsService, list: tournaments.state },
        },
        {
          provide: GolfersService,
          useValue: { allGolfers: golfers.state, getAllGolfers: vi.fn() },
        },
        {
          provide: SeasonsService,
          useValue: fakeSeasonsService([{ year: 2027, is_active: true }]),
        },
        { provide: NotificationService, useValue: notifications },
        { provide: DynamicDialogRef, useValue: dialogRef },
        { provide: DynamicDialogConfig, useValue: {} },
        paypal.sdkProvider,
      ],
    });
    fixture = TestBed.createComponent(TournamentEntryFeePaymentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    golfers.respond([
      { id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE },
      { id: 2, name: 'Bob', affiliation: GolferAffiliation.NON_APL_EMPLOYEE },
    ]);
    tournaments.respond([scramble]);
    await paypal.rendered();
  });

  afterEach(() => paypal.uninstall());

  describe('PayPal SDK', () => {
    it("says PayPal couldn't load, and Retry renders the buttons", async () => {
      paypal.sdkProvider.useValue.load.mockRejectedValueOnce(new Error('blocked'));
      paypal.render.mockClear();

      component.renderPayPalButtons();
      await vi.waitFor(() => expect(component.paypalUnavailable()).toBe(true));
      fixture.detectChanges();

      const error = fixture.nativeElement.querySelector('app-section-error');
      expect(error.textContent).toContain("PayPal couldn't load");
      expect(paypal.render).not.toHaveBeenCalled();

      error.querySelector('button').click();
      await paypal.rendered();
      fixture.detectChanges();
      expect(component.paypalUnavailable()).toBe(false);
      expect(fixture.nativeElement.querySelector('app-section-error')).toBeNull();
    });
  });

  const row = (i: number) => component.getGolferPaymentsArray().at(i);
  const chooseTournament = () =>
    component.tournamentPaymentForm.controls.tournament.setValue(scramble);

  it("loads the active season's tournaments", () => {
    expect(tournamentsService['getList']).toHaveBeenCalledWith(2027);
    expect(component.tournaments()).toEqual([scramble]);
    expect(component.isLoadingTournaments).toBe(false);
  });

  it('shows the tournament picker and Cancel while the tournaments load', () => {
    tournaments.start();
    fixture.detectChanges();
    expect(component.isLoadingTournaments).toBe(true);

    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('p-progressspinner')).toBeNull();
    expect(el.querySelector('p-select#tournament')).not.toBeNull();
    expect(el.textContent).toContain('Cancel');
  });

  it('loads existing entry-fee records when a tournament is chosen', () => {
    chooseTournament();
    expect(component.selectedTournament).toBe(scramble);
    expect(paymentsService['getTournamentEntryFeePaymentInfoList']).toHaveBeenCalledWith(8);
    expect(component.isLoadingPaymentInfoList).toBe(true);
    paymentInfo.respond([]);
    expect(component.isLoadingPaymentInfoList).toBe(false);
  });

  it("shows an error with Retry when the tournament's payment records can't load", async () => {
    chooseTournament();
    paymentInfo.fail();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load payment details");

    const actions = clickActions();
    await paypal.config().onClick!({}, actions);
    expect(actions.reject).toHaveBeenCalled();

    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(paymentInfo.state.retry).toHaveBeenCalled();
  });

  describe('form', () => {
    it('requires a tournament', () => {
      row(0).controls.golfer.setValue('Alice');
      expect(component.tournamentPaymentForm.controls.tournament.hasError('required')).toBe(true);
      expect(component.tournamentPaymentForm.valid).toBe(false);
    });

    it('defaults each golfer to the member fee, which is one of the offered types', () => {
      expect(row(0).value.type).toBe('Member Fee');
      expect(component.typeOptions).toContain(row(0).value.type);
    });

    it('only accepts registered golfer names', () => {
      chooseTournament();
      row(0).controls.golfer.setValue('Nobody');
      expect(row(0).controls.golfer.hasError('golferNameInvalid')).toBe(true);
      row(0).controls.golfer.setValue('Bob');
      expect(component.tournamentPaymentForm.valid).toBe(true);
    });

    it('rejects the same golfer on two rows', async () => {
      chooseTournament();
      paymentInfo.respond([]);
      row(0).controls.golfer.setValue('Alice');
      component.addNewGolferPaymentForm();
      row(1).setValue({ golfer: 'Alice', type: 'Non-Member Fee' });

      expect(component.tournamentPaymentForm.valid).toBe(false);
      expect(component.isDuplicateRow(1)).toBe(true);

      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();

      component.removeNewGolferPaymentForm(1);
      expect(component.tournamentPaymentForm.valid).toBe(true);
    });

    it('totals member and non-member fees for the chosen tournament', () => {
      expect(component.getPaymentTotalAmount()).toBe(0); // no tournament yet
      chooseTournament();
      row(0).setValue({ golfer: 'Alice', type: 'Member Fee' });
      component.addNewGolferPaymentForm();
      row(1).setValue({ golfer: 'Bob', type: 'Non-Member Fee' });
      expect(component.getPaymentTotalAmount()).toBe(100);
    });

    it('charges the member fee for a row left on its default type', () => {
      chooseTournament();
      row(0).controls.golfer.setValue('Alice');
      expect(component.getPaymentTotalAmount()).toBe(40);
    });

    it("shows each row's fee beside it", () => {
      expect(component.rowAmount(0)).toBe(0); // no tournament yet
      chooseTournament();
      component.addNewGolferPaymentForm();
      row(1).setValue({ golfer: 'Bob', type: 'Non-Member Fee' });
      expect([component.rowAmount(0), component.rowAmount(1)]).toEqual([40, 60]);
    });
  });

  describe('PayPal buttons', () => {
    it("refuses to start a payment until the tournament's payment records load", async () => {
      chooseTournament();
      row(0).controls.golfer.setValue('Alice');
      expect(component.tournamentPaymentForm.valid).toBe(true);

      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Error',
        expect.stringContaining('Still loading'),
        5000,
      );

      paymentInfo.respond([]);
      const retry = clickActions();
      await paypal.config().onClick!({}, retry);
      expect(retry.resolve).toHaveBeenCalled();
    });

    it('refuses to start a payment while the form is incomplete', async () => {
      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();
    });

    it('creates the order for the entry-fee total', async () => {
      chooseTournament();
      row(0).controls.golfer.setValue('Alice');
      const actions = createOrderActions();
      await paypal.config().createOrder({}, actions);
      expect(actions.order.create).toHaveBeenCalledWith({
        purchase_units: [
          {
            description: 'APL Tournament Entry Fee (Spring Scramble), 1 golfer',
            amount: { currency_code: 'USD', value: 40 },
          },
        ],
      });
    });

    it('records an approved payment for the tournament and closes', async () => {
      chooseTournament();
      paymentInfo.respond([
        {
          id: 500,
          golfer_id: 1,
          golfer_name: 'Alice',
          year: 2027,
          tournament_id: 8,
          type: 'Member Fee',
          amount_due: 40,
          amount_paid: 0,
          is_paid: false,
        },
      ]);
      row(0).controls.golfer.setValue('Alice');
      component.addNewGolferPaymentForm();
      row(1).setValue({ golfer: 'Bob', type: 'Non-Member Fee' });

      await paypal.config().onApprove(
        {},
        approveActions({
          purchase_units: [
            { description: 'fees', amount: { currency_code: 'USD', value: '100.00' } },
          ],
        }),
      );

      expect(paymentsService['postTournamentEntryFeePaypalTransaction']).toHaveBeenCalledWith(
        expect.objectContaining({
          year: 2027,
          tournament_id: 8,
          amount: 100,
          items: [
            { id: 500, golfer_id: 1, type: 'Member Fee' },
            { golfer_id: 2, type: 'Non-Member Fee' },
          ],
        }),
      );
      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('stays open, showing that it is recording, until the save finishes', async () => {
      const save$ = new Subject<object>();
      paymentsService['postTournamentEntryFeePaypalTransaction'].mockReturnValue(save$);
      chooseTournament();
      row(0).controls.golfer.setValue('Alice');

      await paypal.config().onApprove({}, approveActions({}));
      expect(component.recordingPayment()).toBe(true);
      expect(dialogRef.close).not.toHaveBeenCalled();

      save$.next({});
      save$.complete();
      expect(component.recordingPayment()).toBe(false);
      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('reports a payment that was charged but not recorded, with the PayPal order id', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      paymentsService['postTournamentEntryFeePaypalTransaction'].mockReturnValue(
        throwError(() => apiError('db down', 500)),
      );
      chooseTournament();
      row(0).controls.golfer.setValue('Alice');

      await paypal.config().onApprove({}, approveActions({ id: 'PAYPAL-42' }));

      expect(notifications.showSuccess).not.toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Not Recorded',
        expect.stringContaining('PAYPAL-42'),
        30000,
      );
      expect(component.recordingPayment()).toBe(false);
      expect(dialogRef.close).toHaveBeenCalledWith(false);
    });

    it('does not record a payment PayPal did not complete', async () => {
      await paypal.config().onApprove({}, approveActions({ status: 'VOIDED' }));
      expect(paymentsService['postTournamentEntryFeePaypalTransaction']).not.toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });
  });
});
