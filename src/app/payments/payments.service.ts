import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  LeagueDues,
  LeagueDuesPaymentData,
  LeagueDuesPaymentInfo,
  PaymentOrder,
  PaymentOrderCreate,
  TournamentEntryFeePaymentData,
  TournamentEntryFeePaymentInfo,
} from '../shared/payment.model';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class PaymentsService {
  private http = inject(HttpClient);

  private readonly _leagueDues = new RequestState<LeagueDues[]>();
  /** Dues amounts by type, from `getLeagueDuesList()`. */
  readonly leagueDues = this._leagueDues.asReadonly();

  private readonly _leagueDuesPaymentInfo = new RequestState<LeagueDuesPaymentInfo[]>();
  /** Existing dues payment records, from `getLeagueDuesPaymentInfoList()`. */
  readonly leagueDuesPaymentInfo = this._leagueDuesPaymentInfo.asReadonly();

  private readonly _leagueDuesPayments = new RequestState<LeagueDuesPaymentData[]>();
  /** Dues payments for the treasury list, from `getLeagueDuesPaymentDataList()`. */
  readonly leagueDuesPayments = this._leagueDuesPayments.asReadonly();

  private readonly _tournamentEntryFeePaymentInfo = new RequestState<
    TournamentEntryFeePaymentInfo[]
  >();
  /** Existing entry fee records for a tournament, from `getTournamentEntryFeePaymentInfoList()`. */
  readonly tournamentEntryFeePaymentInfo = this._tournamentEntryFeePaymentInfo.asReadonly();

  private readonly _tournamentEntryFeePayments = new RequestState<
    TournamentEntryFeePaymentData[]
  >();
  /** Entry fee payments for the treasury list, from `getTournamentEntryFeePaymentDataList()`. */
  readonly tournamentEntryFeePayments = this._tournamentEntryFeePayments.asReadonly();

  /** LEAGUE DUES */
  getLeagueDuesList(year?: number): void {
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}&`;
    }
    this._leagueDues.load(() =>
      this.http.get<LeagueDues[]>(environment.apiUrl + 'payments/dues/amounts' + queryParams),
    );
  }

  getLeagueDuesPaymentInfoList(year?: number): void {
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}&`;
    }
    this._leagueDuesPaymentInfo.load(() =>
      this.http.get<LeagueDuesPaymentInfo[]>(
        environment.apiUrl + 'payments/dues/info' + queryParams,
      ),
    );
  }

  getLeagueDuesPaymentDataList(year?: number): void {
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}&`;
    }
    this._leagueDuesPayments.load(() =>
      this.http.get<LeagueDuesPaymentData[]>(
        environment.apiUrl + 'payments/dues/data' + queryParams,
      ),
    );
  }

  updateLeagueDuesPayment(payment: LeagueDuesPaymentData): Observable<LeagueDuesPaymentData> {
    return this.http.patch<LeagueDuesPaymentData>(
      environment.apiUrl + `payments/dues/${payment.id}`,
      payment,
    );
  }

  /** TOURNAMENT ENTRY FEES */
  getTournamentEntryFeePaymentInfoList(tournament_id: number): void {
    this._tournamentEntryFeePaymentInfo.load(() =>
      this.http.get<TournamentEntryFeePaymentInfo[]>(
        environment.apiUrl + `payments/fees/info/${tournament_id}`,
      ),
    );
  }

  getTournamentEntryFeePaymentDataList(tournament_id: number): void {
    this._tournamentEntryFeePayments.load(() =>
      this.http.get<TournamentEntryFeePaymentData[]>(
        environment.apiUrl + `payments/fees/data/${tournament_id}`,
      ),
    );
  }

  updateTournamentEntryFeePayment(
    payment: TournamentEntryFeePaymentData,
  ): Observable<TournamentEntryFeePaymentData> {
    return this.http.patch<TournamentEntryFeePaymentData>(
      environment.apiUrl + `payments/fees/${payment.id}`,
      payment,
    );
  }

  /** PAYPAL ORDERS (backend #505) */

  /** Creates a PayPal order for the golfers; the backend works out the amounts. */
  createPaypalOrder(order: PaymentOrderCreate): Observable<PaymentOrder> {
    return this.http.post<PaymentOrder>(environment.apiUrl + 'payments/paypal/orders', order);
  }

  /** Captures an approved PayPal order and records its payments; returns the receipt. */
  capturePaypalOrder(orderId: string): Observable<PaymentOrder> {
    return this.http.post<PaymentOrder>(
      environment.apiUrl + `payments/paypal/orders/${encodeURIComponent(orderId)}/capture`,
      {},
    );
  }
}
