import { HoleResultData } from '../hole-result.model';

export type HoleScore = Pick<HoleResultData, 'gross_score' | 'max_gross_score'>;

/** `empty` until a score is entered (a new scorecard starts each hole at 0; a cleared input is null) */
export type HoleScoreState = 'empty' | 'valid' | 'out-of-range';

/**
 * Whether a hole's gross score is entered, and if so whether it's between 1 and the maximum the API
 * gave for the hole. Until the API has given one, any score from 1 up counts as valid; the server
 * checks the limit again when the scores are posted.
 */
export function holeScoreState(hole: HoleScore): HoleScoreState {
  const score = hole.gross_score;
  if (!score) {
    return 'empty';
  }
  const max = hole.max_gross_score;
  return score >= 1 && (max === undefined || score <= max) ? 'valid' : 'out-of-range';
}
