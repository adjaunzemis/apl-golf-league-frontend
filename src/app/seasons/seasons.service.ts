import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

import { Season } from './../shared/season.model';
import { environment } from './../../environments/environment';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class SeasonsService {
  private http = inject(HttpClient);

  private readonly _seasons = new RequestState<Season[]>();
  /** Every season, in API order; `undefined` until `getSeasons()` has loaded them. */
  readonly seasons = this._seasons.asReadonly();
  /** The active season, from the season list; `undefined` until that list loads. */
  readonly activeSeason = computed(() => this._seasons.value()?.find((s) => s.is_active));

  /**
   * Loads the season list once: later calls do nothing while it's loaded or loading, so every
   * page can call this on init. After a failure the next call tries again.
   */
  getSeasons(): void {
    if (this._seasons.value() || this._seasons.loading()) {
      return;
    }
    this.loadSeasons();
  }

  /** Creates a season, then refreshes the season list in place. */
  createSeason(year: number): Observable<Season> {
    return this.http
      .post<Season>(environment.apiUrl + 'seasons/', { year })
      .pipe(tap(() => this.loadSeasons({ keepValue: true })));
  }

  /** Makes `year` the active season, then refreshes the season list in place. */
  setActiveSeason(year: number): Observable<Season> {
    return this.http
      .patch<Season>(environment.apiUrl + `seasons/active/${year}`, {})
      .pipe(tap(() => this.loadSeasons({ keepValue: true })));
  }

  private loadSeasons(options: { keepValue?: boolean } = {}): void {
    this._seasons.load(() => this.http.get<Season[]>(environment.apiUrl + 'seasons/'), options);
  }
}
