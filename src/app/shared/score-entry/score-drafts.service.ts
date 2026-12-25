import { Injectable, inject } from '@angular/core';

import { LoggerService } from '../logger.service';

/** Scores being entered, kept on this device until they're posted. */
export interface ScoreDraft<T> {
  /** When it was last saved, as an ISO string. */
  savedAt: string;
  data: T;
}

/** A golfer's (or a scramble team's) scores on one nine: hole number to gross score. */
export interface DraftRound {
  golfer_id: number;
  track_id: number;
  holes: Record<number, number>;
  /** A playing handicap changed by hand, if it was. */
  playing_handicap?: number;
}

const PREFIX = 'apl-score-draft:';
/** Drafts older than this are dropped: a match or tournament that long ago was posted or lost. */
export const DRAFT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Keeps the scores being entered in localStorage, so a dropped signal or a closed tab on the
 * course doesn't lose them. Nothing is posted from a draft: it only fills the card back in.
 * Storage can be unavailable (private browsing, full): then drafts are skipped, with a warning.
 */
@Injectable({ providedIn: 'root' })
export class ScoreDraftsService {
  private log = inject(LoggerService).scoped('ScoreDraftsService');

  constructor() {
    this.prune();
  }

  save<T>(key: string, data: T): void {
    const draft: ScoreDraft<T> = { savedAt: new Date().toISOString(), data };
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(draft));
    } catch (err) {
      this.log.warn('Could not save the scores on this device', err);
    }
  }

  load<T>(key: string): ScoreDraft<T> | null {
    try {
      const text = localStorage.getItem(PREFIX + key);
      if (!text) {
        return null;
      }
      const draft = JSON.parse(text) as ScoreDraft<T>;
      if (!(Date.now() - new Date(draft.savedAt).getTime() < DRAFT_MAX_AGE_MS)) {
        this.clear(key);
        return null;
      }
      return draft;
    } catch (err) {
      this.log.warn('Could not read the scores saved on this device', err);
      return null;
    }
  }

  clear(key: string): void {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch (err) {
      this.log.warn('Could not clear the scores saved on this device', err);
    }
  }

  /** Drops every expired draft, so old ones don't pile up. */
  prune(): void {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(PREFIX)) {
          this.load(key.slice(PREFIX.length));
        }
      }
    } catch (err) {
      this.log.warn('Could not check the scores saved on this device', err);
    }
  }
}

/** A round's entered scores, for a draft; null if nothing is entered. */
export function draftRound(round: {
  golfer_id: number;
  track_id: number;
  holes: { number: number; gross_score: number }[];
}): DraftRound | null {
  const holes: Record<number, number> = {};
  for (const hole of round.holes) {
    if (hole.gross_score) {
      holes[hole.number] = hole.gross_score;
    }
  }
  return Object.keys(holes).length
    ? { golfer_id: round.golfer_id, track_id: round.track_id, holes }
    : null;
}

/** Fills a round's empty holes from its draft; returns how many it filled. */
export function restoreRound(
  round: { golfer_id: number; track_id: number; holes: { number: number; gross_score: number }[] },
  drafts: DraftRound[],
): number {
  const draft = drafts.find(
    (d) => d.golfer_id === round.golfer_id && d.track_id === round.track_id,
  );
  let filled = 0;
  for (const hole of round.holes) {
    const score = draft?.holes[hole.number];
    if (score && !hole.gross_score) {
      hole.gross_score = score;
      filled++;
    }
  }
  return filled;
}
