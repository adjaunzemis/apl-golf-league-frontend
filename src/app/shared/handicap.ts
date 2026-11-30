import { Tee } from './tee.model';

/**
 * Handicap calculations shared by the scorecard components. These mirror the backend's rules; keep
 * them in sync with the API (see AGENTS.md "Validation Rules").
 */

/** Total par of a tee's holes. */
export function computeTeePar(tee: Pick<Tee, 'holes'>): number {
  return tee.holes.reduce((sum, hole) => sum + hole.par, 0);
}

/**
 * Playing handicap for a golfer on a tee (USGA 2020 Rules of Handicapping 6.1):
 * `round(index × slope / 113 + (rating − par))`. Undefined when the golfer has no handicap index.
 */
export function computePlayingHandicap(
  golfer: { handicap_index?: number },
  tee: Pick<Tee, 'holes' | 'rating' | 'slope'>,
): number | undefined {
  if (golfer.handicap_index === undefined) {
    return undefined;
  }
  return Math.round(
    golfer.handicap_index * (tee.slope / 113.0) + (tee.rating - computeTeePar(tee)),
  );
}

/**
 * Handicap strokes received on a hole, given its stroke index (1 = hardest) and the golfer's playing
 * handicap. The playing handicap is doubled and spread across 18 stroke indexes, one stroke per index
 * from the hardest, wrapping for each full 18. A plus handicap (negative) gives a stroke back (−1) on
 * the easiest holes. No handicap → 0.
 */
export function computeHandicapStrokes(
  strokeIndex: number,
  playingHandicap: number | undefined,
): number {
  if (playingHandicap === undefined) {
    return 0;
  }
  if (playingHandicap < 0) {
    // plus-handicap
    return -playingHandicap * 2 > 18 - strokeIndex ? -1 : 0;
  }
  return (
    Math.floor((playingHandicap * 2) / 18) + ((playingHandicap * 2) % 18 >= strokeIndex ? 1 : 0)
  );
}
