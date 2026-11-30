import { HttpTestingController } from '@angular/common/http/testing';

import { PaymentsService } from './payments.service';
import { api, expectLoadEmits, ListenerCase, setupServiceTest } from '../testing/service-testing';
import {
  LeagueDuesPaymentData,
  LeagueDuesPaypalTransaction,
  TournamentEntryFeePaymentData,
  TournamentEntryFeePaypalTransaction,
} from '../shared/payment.model';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(PaymentsService)));
  afterEach(() => http.verify());

  const cases: ListenerCase<PaymentsService>[] = [
    {
      name: 'getLeagueDuesList',
      load: (s) => s.getLeagueDuesList(2026),
      listener: (s) => s.getLeagueDuesListUpdateListener(),
      url: 'payments/dues/amounts?year=2026&',
    },
    {
      name: 'getLeagueDuesList (no year)',
      load: (s) => s.getLeagueDuesList(),
      listener: (s) => s.getLeagueDuesListUpdateListener(),
      url: 'payments/dues/amounts',
    },
    {
      name: 'getLeagueDuesPaymentInfoList',
      load: (s) => s.getLeagueDuesPaymentInfoList(2026),
      listener: (s) => s.getLeagueDuesPaymentInfoListUpdateListener(),
      url: 'payments/dues/info?year=2026&',
    },
    {
      name: 'getLeagueDuesPaymentDataList',
      load: (s) => s.getLeagueDuesPaymentDataList(2026),
      listener: (s) => s.getLeagueDuesPaymentDataListUpdateListener(),
      url: 'payments/dues/data?year=2026&',
    },
    {
      name: 'getTournamentEntryFeePaymentInfoList',
      load: (s) => s.getTournamentEntryFeePaymentInfoList(8),
      listener: (s) => s.getTournamentEntryFeePaymentInfoListUpdateListener(),
      url: 'payments/fees/info/8',
    },
    {
      name: 'getTournamentEntryFeePaymentDataList',
      load: (s) => s.getTournamentEntryFeePaymentDataList(8),
      listener: (s) => s.getTournamentEntryFeePaymentDataListUpdateListener(),
      url: 'payments/fees/data/8',
    },
  ];

  it.each(cases)('$name: GET $url and emit the response', (c) => expectLoadEmits(service, http, c));

  it('updateLeagueDuesPayment: PATCH payments/dues/:id', () => {
    const p = { id: 11, amount_paid: 50 } as LeagueDuesPaymentData;
    service.updateLeagueDuesPayment(p).subscribe();
    const req = http.expectOne(api('payments/dues/11'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toBe(p);
    req.flush(p);
  });

  it('updateTournamentEntryFeePayment: PATCH payments/fees/:id', () => {
    const p = { id: 12, amount_paid: 40 } as TournamentEntryFeePaymentData;
    service.updateTournamentEntryFeePayment(p).subscribe();
    const req = http.expectOne(api('payments/fees/12'));
    expect(req.request.method).toBe('PATCH');
    req.flush(p);
  });

  it('postLeagueDuesPaypalTransaction: POST payments/dues/ with the transaction', () => {
    const t = { year: 2026, amount: 50 } as LeagueDuesPaypalTransaction;
    service.postLeagueDuesPaypalTransaction(t).subscribe();
    const req = http.expectOne(api('payments/dues/'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(t);
    req.flush({});
  });

  it('postTournamentEntryFeePaypalTransaction: POST payments/fees/ with the transaction', () => {
    const t = { tournament_id: 8, amount: 40 } as unknown as TournamentEntryFeePaypalTransaction;
    service.postTournamentEntryFeePaypalTransaction(t).subscribe();
    const req = http.expectOne(api('payments/fees/'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(t);
    req.flush({});
  });
});
