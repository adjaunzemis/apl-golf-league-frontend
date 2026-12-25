import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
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
  fakeRequestState,
  mockNotificationService,
  fakeSeasonsService,
} from 'src/app/testing/component-testing';
import {
  approveActions,
  approveData,
  clickActions,
  installFakePayPal,
  paymentOrder,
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
      createPaypalOrder: vi.fn(() => of(paymentOrder('Created', { order_id: 'ORDER-8' }))),
      capturePaypalOrder: vi.fn(() => of(paymentOrder('Recorded'))),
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
  /** A golfer's entry fee record for the scramble, as signing up makes it. */
  const record = (
    golfer_id: number,
    golfer_name: string,
    fields: Partial<TournamentEntryFeePaymentInfo> = {},
  ): TournamentEntryFeePaymentInfo => ({
    id: 500 + golfer_id,
    golfer_id,
    golfer_name,
    year: 2027,
    tournament_id: 8,
    type: 'Member Fee',
    amount_due: 40,
    amount_paid: 0,
    is_paid: false,
    ...fields,
  });
  const signedUp = () =>
    paymentInfo.respond([
      record(1, 'Alice'),
      record(2, 'Bob', { type: 'Non-Member Fee', amount_due: 60 }),
    ]);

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
      row(1).setValue({ golfer: 'Alice' });

      expect(component.tournamentPaymentForm.valid).toBe(false);
      expect(component.isDuplicateRow(1)).toBe(true);

      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();

      component.removeNewGolferPaymentForm(1);
      expect(component.tournamentPaymentForm.valid).toBe(true);
    });

    it("totals each golfer's fee from their sign-up", () => {
      expect(component.getPaymentTotalAmount()).toBe(0); // no tournament yet
      chooseTournament();
      signedUp();
      row(0).controls.golfer.setValue('Alice');
      component.addNewGolferPaymentForm();
      row(1).controls.golfer.setValue('Bob');
      expect([component.rowAmount(0), component.rowAmount(1)]).toEqual([40, 60]);
      expect(component.getPaymentTotalAmount()).toBe(100);
    });

    it("shows each row's fee type, as fixed when the golfer signed up", () => {
      chooseTournament();
      signedUp();
      row(0).controls.golfer.setValue('Bob');
      fixture.detectChanges();

      expect(component.rowFee(0)).toBe('Non-Member Fee');
      expect(fixture.nativeElement.textContent).toContain('Fee for golfer 1: Non-Member Fee');
    });

    it('charges only what is left of a partly paid fee', () => {
      chooseTournament();
      paymentInfo.respond([record(1, 'Alice', { amount_paid: 15 })]);
      row(0).controls.golfer.setValue('Alice');
      expect(component.rowAmount(0)).toBe(25);
    });

    it("says when a golfer isn't signed up or has already paid", () => {
      chooseTournament();
      paymentInfo.respond([record(1, 'Alice', { amount_paid: 40, is_paid: true })]);
      row(0).controls.golfer.setValue('Alice');
      component.addNewGolferPaymentForm();
      row(1).controls.golfer.setValue('Bob');

      expect([component.rowFee(0), component.rowFee(1)]).toEqual(['Already paid', 'Not signed up']);
      expect(component.getPaymentTotalAmount()).toBe(0);
    });

    it('shows no fee until a golfer and their records are in', () => {
      expect(component.rowFee(0)).toBe('');
      chooseTournament();
      row(0).controls.golfer.setValue('Alice');
      expect(component.rowFee(0)).toBe(''); // records still loading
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

      signedUp();
      const retry = clickActions();
      await paypal.config().onClick!({}, retry);
      expect(retry.resolve).toHaveBeenCalled();
    });

    it('refuses to start a payment while the form is incomplete', async () => {
      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();
    });

    it("refuses to start a payment for a golfer who isn't signed up or has paid", async () => {
      chooseTournament();
      paymentInfo.respond([record(1, 'Alice', { amount_paid: 40, is_paid: true })]);
      row(0).controls.golfer.setValue('Alice');

      const actions = clickActions();
      await paypal.config().onClick!({}, actions);

      expect(actions.reject).toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Error',
        expect.stringContaining('already paid'),
        5000,
      );
    });

    it('asks the backend for an order with the tournament and golfer ids, not amounts', async () => {
      chooseTournament();
      signedUp();
      row(0).controls.golfer.setValue('Alice');
      component.addNewGolferPaymentForm();
      row(1).controls.golfer.setValue('Bob');

      await expect(paypal.config().createOrder()).resolves.toBe('ORDER-8');

      expect(paymentsService['createPaypalOrder']).toHaveBeenCalledWith({
        kind: 'TOURNAMENT_ENTRY_FEES',
        tournament_id: 8,
        items: [{ golfer_id: 1 }, { golfer_id: 2 }],
      });
    });

    it('captures the approved order through the backend and closes', async () => {
      chooseTournament();
      signedUp();
      row(0).controls.golfer.setValue('Alice');

      await paypal.config().onApprove(approveData('ORDER-8'), approveActions());

      expect(paymentsService['capturePaypalOrder']).toHaveBeenCalledWith('ORDER-8');
      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });
  });
});
