import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { RoundData } from '../shared/round.model';
import { environment } from './../../environments/environment';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class RoundsService {
  private http = inject(HttpClient);

  private readonly _rounds = new RequestState<RoundData[]>();
  /** The rounds most recently requested with `getRounds()`. */
  readonly rounds = this._rounds.asReadonly();

  getRounds(golferId?: number, year?: number): void {
    let queryParams = `?`;
    if (golferId) {
      queryParams += `golfer_id=${golferId}&`;
    }
    if (year) {
      queryParams += `year=${year}&`;
    }
    this._rounds.load(() =>
      this.http.get<RoundData[]>(environment.apiUrl + 'rounds/' + queryParams),
    );
  }

  /** Clears the rounds, so a newly opened page never shows the previous page's rounds. */
  resetRounds(): void {
    this._rounds.reset();
  }
}
