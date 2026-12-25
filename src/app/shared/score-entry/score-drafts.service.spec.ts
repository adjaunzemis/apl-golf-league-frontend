import { TestBed } from '@angular/core/testing';

import {
  DRAFT_MAX_AGE_MS,
  DraftRound,
  draftRound,
  restoreRound,
  ScoreDraftsService,
} from './score-drafts.service';

describe('ScoreDraftsService', () => {
  let drafts: ScoreDraftsService;

  beforeEach(() => {
    localStorage.clear();
    drafts = TestBed.inject(ScoreDraftsService);
  });

  afterEach(() => vi.useRealTimers());

  it('keeps a draft until it is cleared', () => {
    drafts.save('flight-match:5', { rounds: [] });
    expect(drafts.load('flight-match:5')?.data).toEqual({ rounds: [] });
    drafts.clear('flight-match:5');
    expect(drafts.load('flight-match:5')).toBeNull();
  });

  it('drops a draft once it is too old', () => {
    vi.useFakeTimers();
    drafts.save('flight-match:5', {});
    vi.advanceTimersByTime(DRAFT_MAX_AGE_MS + 1);
    expect(drafts.load('flight-match:5')).toBeNull();
    expect(localStorage.getItem('apl-score-draft:flight-match:5')).toBeNull();
  });

  it('skips a draft it cannot read, without throwing', () => {
    localStorage.setItem('apl-score-draft:flight-match:5', '{not json');
    expect(drafts.load('flight-match:5')).toBeNull();
  });

  it('keeps going when storage is full', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => drafts.save('flight-match:5', {})).not.toThrow();
    vi.restoreAllMocks();
  });
});

describe('draft rounds', () => {
  const round = (scores: number[]) => ({
    golfer_id: 7,
    track_id: 1,
    holes: scores.map((gross_score, i) => ({ number: i + 1, gross_score })),
  });

  it('saves only the holes with a score, and nothing for an empty round', () => {
    expect(draftRound(round([4, 0, 5]))).toEqual({
      golfer_id: 7,
      track_id: 1,
      holes: { 1: 4, 3: 5 },
    });
    expect(draftRound(round([0, 0]))).toBeNull();
  });

  it("fills only a round's empty holes, and only from its own golfer and nine", () => {
    const card = round([0, 6, 0]);
    const saved: DraftRound[] = [
      { golfer_id: 7, track_id: 1, holes: { 1: 4, 2: 5, 3: 3 } },
      { golfer_id: 8, track_id: 1, holes: { 1: 9 } },
    ];
    expect(restoreRound(card, saved)).toBe(2);
    expect(card.holes.map((h) => h.gross_score)).toEqual([4, 6, 3]);
    expect(restoreRound(round([0]), [{ golfer_id: 7, track_id: 2, holes: { 1: 4 } }])).toBe(0);
  });
});
