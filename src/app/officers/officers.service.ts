import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';

import { Officer } from './../shared/officer.model';
import { environment } from './../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class OfficersService {
  private http = inject(HttpClient);

  private readonly _officers = signal<Officer[]>([]);
  /** Officers for the year most recently loaded with `getOfficersList()`. */
  readonly officers = this._officers.asReadonly();

  private readonly _loading = signal(false);
  /** True while `getOfficersList()` is waiting for the API. */
  readonly loading = this._loading.asReadonly();

  getOfficersList(year?: number): void {
    this._loading.set(true);
    this.getOfficersListObservable(year)
      .pipe(finalize(() => this._loading.set(false)))
      .subscribe({
        next: (result) => this._officers.set(result),
        // errorInterceptor has already shown the user a message; keep the previous list.
        error: () => undefined,
      });
  }

  getOfficersListObservable(year?: number): Observable<Officer[]> {
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}`;
    }
    return this.http.get<Officer[]>(environment.apiUrl + 'officers/' + queryParams);
  }

  createOfficer(officer: Officer): Observable<Officer> {
    return this.http.post<Officer>(environment.apiUrl + 'officers/', officer).pipe(
      tap(() => {
        this.getOfficersList(officer.year);
      }),
    );
  }

  updateOfficer(officerId: number, officer: Partial<Officer>): Observable<Officer> {
    return this.http.patch<Officer>(environment.apiUrl + `officers/${officerId}`, officer).pipe(
      tap((updated) => {
        this.getOfficersList(updated.year);
      }),
    );
  }
}
