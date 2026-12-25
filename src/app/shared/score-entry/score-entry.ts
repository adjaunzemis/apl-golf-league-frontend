import { holeScoreState, HoleScore } from '../scorecard/hole-score';

/** Outline for an entered score outside 1 to the hole's maximum. */
export const OUT_OF_RANGE = 'ring-2 ring-red-500 dark:ring-red-400';

/** Hides a number input's spin buttons, so a score box shows just the score. */
export const SCORE_BOX =
  '[appearance:textfield] px-0 text-center [&::-webkit-inner-spin-button]:appearance-none';

/** Plus or minus on a phone: an empty hole starts at par, then steps by one, never below 1. */
export function stepScore(hole: HoleScore & { par: number }, delta: 1 | -1): void {
  hole.gross_score = hole.gross_score ? Math.max(1, hole.gross_score + delta) : hole.par;
}

/** A score typed in: a cleared box is no score yet (0). */
export function typedScore(value: number | string | null | undefined): number {
  return Number(value) || 0;
}

/** Whether an entered score is outside 1 to the maximum the API gave for the hole. */
export function isOutOfRange(hole: HoleScore): boolean {
  return holeScoreState(hole) === 'out-of-range';
}

/** Scores still to enter, e.g. "16 scores left". */
export function scoresLeftText(left: number): string {
  return `${left} ${left === 1 ? 'score' : 'scores'} left`;
}
