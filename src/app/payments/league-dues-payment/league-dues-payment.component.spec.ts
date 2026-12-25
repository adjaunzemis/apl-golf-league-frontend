import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

import { LeagueDuesPaymentComponent } from './league-dues-payment.component';
import { PaymentsService } from '../payments.service';
import { GolfersService } from '../../golfers/golfers.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { LeagueDues, LeagueDuesPaymentInfo } from '../../shared/payment.model';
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

describe('LeagueDuesPaymentComponent', () => {
  let fixture: ComponentFixture<LeagueDuesPaymentComponent>;
  let component: LeagueDuesPaymentComponent;
  let paypal: ReturnType<typeof installFakePayPal>;
  let golfers: FakeRequestState<Golfer[]>;
  let dues: FakeRequestState<LeagueDues[]>;
  let paymentInfo: FakeRequestState<LeagueDuesPaymentInfo[]>;
  let paymentsService: Record<string, ReturnType<typeof vi.fn>>;
  let dialogRef: { close: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  const golfer = (id: number, name: string): Golfer => ({
    id,
    name,
    affiliation: GolferAffiliation.APL_EMPLOYEE,
  });

  let seasonsService: ReturnType<typeof fakeSeasonsService>;

  beforeEach(async () => {
    seasonsService = fakeSeasonsService([{ year: 2027, is_active: true }]);
    paypal = installFakePayPal();
    golfers = fakeRequestState();
    dues = fakeRequestState();
    paymentInfo = fakeRequestState();
    paymentsService = {
      getLeagueDuesList: vi.fn(() => dues.start()),
      getLeagueDuesPaymentInfoList: vi.fn(() => paymentInfo.start()),
      postLeagueDuesPaypalTransaction: vi.fn(() => of({})),
    };
    dialogRef = { close: vi.fn() };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [LeagueDuesPaymentComponent],
      providers: [
        {
          provide: PaymentsService,
          useValue: {
            ...paymentsService,
            leagueDues: dues.state,
            leagueDuesPaymentInfo: paymentInfo.state,
          },
        },
        {
          provide: GolfersService,
          useValue: { allGolfers: golfers.state, getAllGolfers: vi.fn() },
        },
        { provide: SeasonsService, useValue: seasonsService },
        { provide: NotificationService, useValue: notifications },
        { provide: DynamicDialogRef, useValue: dialogRef },
        { provide: DynamicDialogConfig, useValue: {} },
        paypal.sdkProvider,
      ],
    });
    fixture = TestBed.createComponent(LeagueDuesPaymentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    golfers.respond([golfer(1, 'Alice'), golfer(2, 'Bob')]);
    dues.respond([
      { id: 1, year: 2027, type: 'Flight Dues', amount: 50 },
      { id: 2, year: 2027, type: 'Tournament-Only Dues', amount: 20 },
    ]);
    paymentInfo.respond([
      {
        id: 300,
        golfer_id: 1,
        golfer_name: 'Alice',
        year: 2027,
        type: 'Flight Dues',
        amount_due: 50,
        amount_paid: 0,
        is_paid: false,
      },
    ]);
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

    it("doesn't render the buttons once the dialog has closed", async () => {
      let resolve!: (value: unknown) => void;
      paypal.sdkProvider.useValue.load.mockReturnValueOnce(new Promise((r) => (resolve = r)));
      paypal.render.mockClear();

      component.renderPayPalButtons();
      fixture.destroy();
      resolve((globalThis as { paypal?: unknown }).paypal);
      await new Promise((r) => setTimeout(r));

      expect(paypal.render).not.toHaveBeenCalled();
    });
  });

  const row = (i: number) => component.getGolferPaymentsArray().at(i);
  const fillRow = (i: number, golferName: string, type: string) =>
    row(i).setValue({ golfer: golferName, type });

  it('loads dues for the active season and renders the PayPal buttons', () => {
    expect(paymentsService['getLeagueDuesList']).toHaveBeenCalledWith(2027);
    expect(paymentsService['getLeagueDuesPaymentInfoList']).toHaveBeenCalledWith(2027);
    expect(component.leagueDuesFlight()).toBe(50);
    expect(component.leagueDuesTournamentOnly()).toBe(20);
    expect(paypal.render).toHaveBeenCalled();
  });

  describe('form', () => {
    it('starts with one empty, invalid golfer row', () => {
      expect(component.getGolferPaymentsArray().length).toBe(1);
      expect(component.golferPaymentsForm.valid).toBe(false);
    });

    it('only accepts registered golfer names', () => {
      fillRow(0, 'Nobody', 'Flight Dues');
      expect(row(0).controls.golfer.hasError('golferNameInvalid')).toBe(true);
      fillRow(0, 'Alice', 'Flight Dues');
      expect(component.golferPaymentsForm.valid).toBe(true);
    });

    it('requires a dues type', () => {
      fillRow(0, 'Alice', '');
      expect(row(0).controls.type.hasError('required')).toBe(true);
    });

    it('rejects the same golfer on two rows, even with different dues types', async () => {
      fillRow(0, 'Alice', 'Flight Dues');
      component.addNewGolferPaymentForm();
      fillRow(1, 'Alice', 'Tournament-Only Dues');

      expect(component.golferPaymentsForm.valid).toBe(false);
      expect(component.isDuplicateRow(0)).toBe(false);
      expect(component.isDuplicateRow(1)).toBe(true);

      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();

      fillRow(1, 'Bob', 'Tournament-Only Dues');
      expect(component.golferPaymentsForm.valid).toBe(true);
    });

    it('adds and removes golfer rows', () => {
      component.addNewGolferPaymentForm();
      expect(component.getGolferPaymentsArray().length).toBe(2);
      expect(component.filteredGolferNameOptionsArray.length).toBe(2);
      component.removeNewGolferPaymentForm(0);
      expect(component.getGolferPaymentsArray().length).toBe(1);
      expect(component.filteredGolferNameOptionsArray.length).toBe(1);
    });

    it('filters golfer suggestions case-insensitively', () => {
      component.filterGolfers({ query: 'AL' } as never, 0);
      expect(component.filteredGolferNameOptionsArray[0]).toEqual(['Alice']);
    });

    it('totals dues by type', () => {
      fillRow(0, 'Alice', 'Flight Dues');
      component.addNewGolferPaymentForm();
      fillRow(1, 'Bob', 'Tournament-Only Dues');
      expect(component.getPaymentTotalAmount()).toBe(70);
    });

    it("shows each row's amount beside it", () => {
      fillRow(0, 'Alice', 'Flight Dues');
      component.addNewGolferPaymentForm();
      fillRow(1, 'Bob', 'Tournament-Only Dues');
      expect([component.rowAmount(0), component.rowAmount(1)]).toEqual([50, 20]);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).textContent).toContain('$50');
    });
  });

  it('swaps the form for a keep-this-open screen while recording, keeping the PayPal buttons', () => {
    const el: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    component.recordingPayment.set(true);
    fixture.detectChanges();
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Keep this open');
    expect(el.querySelector('form')?.closest('.hidden')).not.toBeNull();
    // Hidden, not removed, so PayPal's buttons survive and a second payment can't start
    expect(component.paypalElement().nativeElement.isConnected).toBe(true);
  });

  it('shows a placeholder row, not a spinner, until the dues records load', () => {
    const el: HTMLElement = fixture.nativeElement;
    fixture.detectChanges();
    expect(el.querySelector('[aria-label="Loading dues"]')).toBeNull();
    expect(el.querySelector('form')).not.toBeNull();

    paymentInfo.start();
    fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();

    expect(el.querySelector('p-progressspinner')).toBeNull();
    expect(el.querySelector('[aria-busy="true"][aria-label="Loading dues"]')).not.toBeNull();
    expect(el.querySelector('form')).toBeNull();
    expect(el.textContent).toContain('Cancel');
  });

  it("shows an error with Retry when the dues details can't load, and blocks payment", async () => {
    const el: HTMLElement = fixture.nativeElement;
    paymentInfo.fail();
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load dues details");
    expect(el.querySelector('form')).toBeNull();

    const actions = clickActions();
    await paypal.config().onClick!({}, actions);
    expect(actions.reject).toHaveBeenCalled();

    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(paymentInfo.state.retry).toHaveBeenCalled();
    expect(dues.state.retry).not.toHaveBeenCalled(); // only the list that failed
  });

  it("shows the same error and blocks payment when the seasons can't load", async () => {
    const el: HTMLElement = fixture.nativeElement;
    seasonsService.start();
    seasonsService.fail();
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load dues details");

    const actions = clickActions();
    await paypal.config().onClick!({}, actions);
    expect(actions.reject).toHaveBeenCalled();

    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(seasonsService.seasons.retry).toHaveBeenCalled();
  });

  describe('PayPal buttons', () => {
    it('refuses to start a payment while the form is incomplete', async () => {
      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalled();
    });

    it('refuses to start a payment until the dues records have loaded', async () => {
      fillRow(0, 'Alice', 'Flight Dues');
      paymentInfo.start();

      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.reject).toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalledWith(
        'Payment Error',
        expect.stringContaining('Still loading'),
        5000,
      );
    });

    it('lets a complete form through to PayPal', async () => {
      fillRow(0, 'Alice', 'Flight Dues');
      const actions = clickActions();
      await paypal.config().onClick!({}, actions);
      expect(actions.resolve).toHaveBeenCalled();
    });

    it('creates the order for the dues total', async () => {
      fillRow(0, 'Alice', 'Flight Dues');
      component.addNewGolferPaymentForm();
      fillRow(1, 'Bob', 'Flight Dues');
      const actions = createOrderActions();
      await paypal.config().createOrder({}, actions);
      expect(actions.order.create).toHaveBeenCalledWith({
        purchase_units: [
          {
            description: 'APL Golf League Dues (2027), 2 golfers',
            amount: { currency_code: 'USD', value: 100 },
          },
        ],
      });
    });

    it('records an approved payment against existing and new dues entries, then closes', async () => {
      fillRow(0, 'Alice', 'Flight Dues'); // Alice already has a dues entry (id 300)
      component.addNewGolferPaymentForm();
      fillRow(1, 'Bob', 'Tournament-Only Dues'); // Bob doesn't, so a new entry is created

      await paypal.config().onApprove(
        {},
        approveActions({
          purchase_units: [
            { description: 'dues', amount: { currency_code: 'USD', value: '70.00' } },
          ],
        }),
      );

      expect(paymentsService['postLeagueDuesPaypalTransaction']).toHaveBeenCalledWith({
        year: 2027,
        amount: 70,
        description: 'dues',
        items: [
          { id: 300, golfer_id: 1, type: 'Flight Dues' },
          { golfer_id: 2, type: 'Tournament-Only Dues' },
        ],
        resource_id: 'PAYPAL-1',
        update_time: '2027-01-01T00:00:00Z',
        payer_name: 'Pat Payer',
        payer_email: 'pat@example.com',
      });
      expect(notifications.showSuccess).toHaveBeenCalled();
      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('stays open, showing that it is recording, until the save finishes', async () => {
      const save$ = new Subject<object>();
      paymentsService['postLeagueDuesPaypalTransaction'].mockReturnValue(save$);
      fillRow(0, 'Alice', 'Flight Dues');

      await paypal.config().onApprove({}, approveActions({}));
      expect(component.recordingPayment()).toBe(true);
      expect(dialogRef.close).not.toHaveBeenCalled();
      expect(notifications.showSuccess).not.toHaveBeenCalled();

      save$.next({});
      save$.complete();
      expect(component.recordingPayment()).toBe(false);
      expect(notifications.showSuccess).toHaveBeenCalled();
      expect(dialogRef.close).toHaveBeenCalledWith(true);
    });

    it('reports a payment that was charged but not recorded, with the PayPal order id', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      paymentsService['postLeagueDuesPaypalTransaction'].mockReturnValue(
        throwError(() => apiError('db down', 500)),
      );
      fillRow(0, 'Alice', 'Flight Dues');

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
      fillRow(0, 'Alice', 'Flight Dues');
      await paypal.config().onApprove({}, approveActions({ status: 'PENDING' }));
      expect(paymentsService['postLeagueDuesPaypalTransaction']).not.toHaveBeenCalled();
      expect(notifications.showError).toHaveBeenCalled();
      expect(dialogRef.close).not.toHaveBeenCalled();
    });

    it('warns when the payer cancels', () => {
      paypal.config().onCancel!({});
      expect(notifications.showWarning).toHaveBeenCalledWith(
        'Payment Cancelled',
        'Payment cancelled!',
        5000,
      );
    });

    it('reports PayPal errors', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      paypal.config().onError!(new Error('sdk'));
      expect(notifications.showError).toHaveBeenCalled();
    });
  });

  it('closes without paying on cancel', () => {
    component.onCancelClick();
    expect(dialogRef.close).toHaveBeenCalledWith();
  });
});
