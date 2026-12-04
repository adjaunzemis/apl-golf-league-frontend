import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from './../../environments/environment';
import { MatchData, MatchInput } from '../shared/match.model';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class MatchesService {
  private http = inject(HttpClient);

  private readonly _match = new RequestState<MatchData>();
  /** The match most recently requested with `getMatch()`, with its rounds. */
  readonly match = this._match.asReadonly();

  getMatch(id: number): void {
    this._match.load(() => this.http.get<MatchData>(environment.apiUrl + `matches/${id}`));
  }

  postMatchRounds(matchInput: MatchInput): Observable<MatchData> {
    return this.http.post<MatchData>(environment.apiUrl + 'matches/rounds', matchInput);
  }
}
