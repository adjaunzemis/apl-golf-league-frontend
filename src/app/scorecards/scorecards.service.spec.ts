import { HttpTestingController } from '@angular/common/http/testing';

import { ScorecardsService } from './scorecards.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { ScorecardPreviewInput } from '../shared/handicap.model';

describe('ScorecardsService', () => {
  let service: ScorecardsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(ScorecardsService)));
  afterEach(() => http.verify());

  const input: ScorecardPreviewInput = {
    date_played: new Date('2026-06-15T14:00:00Z'),
    golfers: [{ golfer_id: 1, tee_id: 2, playing_handicap: null, side: null }],
  };

  it('POSTs the golfers and tees and holds the preview', () => {
    service.previewScorecard(input);
    const req = http.expectOne(api('handicaps/scorecard-preview'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(input);
    expect(service.preview.loading()).toBe(true);
    req.flush({ track_id: 1, golfers: [], side_holes: [] });
    expect(service.preview.value()?.track_id).toBe(1);
  });

  it('cancels an older preview still running, and keeps the last one on screen', () => {
    service.previewScorecard(input);
    http.expectOne(api('handicaps/scorecard-preview')).flush({ track_id: 1 });
    service.previewScorecard(input);
    const older = http.expectOne(api('handicaps/scorecard-preview'));
    service.previewScorecard(input);
    expect(older.cancelled).toBe(true);
    expect(service.preview.value()).toEqual({ track_id: 1 });
    http.expectOne(api('handicaps/scorecard-preview')).flush({ track_id: 2 });
    expect(service.preview.value()).toEqual({ track_id: 2 });
  });

  it('forgets the preview', () => {
    service.previewScorecard(input);
    http.expectOne(api('handicaps/scorecard-preview')).flush({ track_id: 1 });
    service.clearPreview();
    expect(service.preview.value()).toBeUndefined();
  });
});
