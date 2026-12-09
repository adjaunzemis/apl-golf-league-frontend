import { HoleResultData } from '../hole-result.model';

type HoleScore = Pick<HoleResultData, 'gross_score' | 'par' | 'handicap_strokes'>;

/** `empty` until a score is entered (a new scorecard starts each hole at 0; a cleared input is null) */
export type HoleScoreState = 'empty' | 'valid' | 'out-of-range';

/** The most strokes a league match accepts on a hole: 2 x par + handicap strokes. */
export function maxHoleScore(hole: HoleScore): number {
  return 2 * hole.par + hole.handicap_strokes;
}

/** Whether a hole's gross score is entered, and if so whether it's between 1 and `maxHoleScore`. */
export function holeScoreState(hole: HoleScore): HoleScoreState {
  const score = hole.gross_score;
  if (!score) {
    return 'empty';
  }
  return score >= 1 && score <= maxHoleScore(hole) ? 'valid' : 'out-of-range';
}
