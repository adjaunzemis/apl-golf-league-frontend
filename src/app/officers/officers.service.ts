import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';

import { Officer } from './../shared/officer.model';
import { environment } from './../../environments/environment';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class OfficersService {
  private http = inject(HttpClient);

  private readonly _officers = new RequestState<Officer[]>();
  /** Officers for the year most recently loaded with `getOfficersList()`. */
  readonly officers = this._officers.asReadonly();

  /** The year of the last `getOfficersList()`, to skip asking again. */
  private requestedYear?: number;

  /** Loads a year's officers. Pass `keepValue` to refresh them without going back to loading. */
  getOfficersList(year?: number, options: { keepValue?: boolean } = {}): void {
    this.requestedYear = year;
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}`;
    }
    this._officers.load(
      () => this.http.get<Officer[]>(environment.apiUrl + 'officers/' + queryParams),
      options,
    );
  }

  /**
   * Loads a year's officers unless they're loaded or loading already, so several parts of a page
   * can each ask. After a failure the next call tries again.
   */
  ensureOfficersList(year: number): void {
    if (year === this.requestedYear && !this._officers.error()) {
      return;
    }
    this.getOfficersList(year);
  }

  /** Creates an officer, then refreshes that year's list in place. */
  createOfficer(officer: Officer): Observable<Officer> {
    return this.http
      .post<Officer>(environment.apiUrl + 'officers/', officer)
      .pipe(tap(() => this.getOfficersList(officer.year, { keepValue: true })));
  }

  /** Updates an officer, then refreshes their year's list in place. */
  updateOfficer(officerId: number, officer: Partial<Officer>): Observable<Officer> {
    return this.http
      .patch<Officer>(environment.apiUrl + `officers/${officerId}`, officer)
      .pipe(tap((updated) => this.getOfficersList(updated.year, { keepValue: true })));
  }
}
