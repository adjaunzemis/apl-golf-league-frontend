import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from './../../environments/environment';
import { MatchData, MatchInput, MatchPreview, MatchPreviewInput } from '../shared/match.model';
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

  private readonly _preview = new RequestState<MatchPreview>();
  /**
   * The latest `previewRounds()` result: playing handicaps, strokes, team results and points,
   * computed by the server without saving anything.
   */
  readonly preview = this._preview.asReadonly();

  /** Previews rounds as a match; a newer call cancels an older one still running. */
  previewRounds(input: MatchPreviewInput): void {
    this._preview.load(
      () => this.http.post<MatchPreview>(environment.apiUrl + 'matches/preview', input),
      { keepValue: true },
    );
  }

  /** Forgets the last preview, e.g. when a new scorecard is generated. */
  clearPreview(): void {
    this._preview.reset();
  }

  postMatchRounds(matchInput: MatchInput): Observable<MatchData> {
    return this.http.post<MatchData>(environment.apiUrl + 'matches/rounds', matchInput);
  }
}
