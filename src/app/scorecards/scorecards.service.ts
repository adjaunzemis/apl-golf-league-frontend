import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { environment } from 'src/environments/environment';
import { ScorecardPreview, ScorecardPreviewInput } from '../shared/handicap.model';
import { RequestState } from '../shared/request-state';

/** Printed scorecards that aren't for a flight match (#409). */
@Injectable({
  providedIn: 'root',
})
export class ScorecardsService {
  private http = inject(HttpClient);

  private readonly _preview = new RequestState<ScorecardPreview>();
  /** The latest `previewScorecard()` result: each golfer's handicap and strokes. */
  readonly preview = this._preview.asReadonly();

  /** Asks for a card's strokes; a newer call cancels an older one still running. */
  previewScorecard(input: ScorecardPreviewInput): void {
    this._preview.load(
      () =>
        this.http.post<ScorecardPreview>(environment.apiUrl + 'handicaps/scorecard-preview', input),
      { keepValue: true },
    );
  }

  /** Forgets the last preview, e.g. when the card has no golfers. */
  clearPreview(): void {
    this._preview.reset();
  }
}
