/**
 * A stand-in for the server's qualifying round scoring (#362), for the visual tests only: each hole
 * is capped at par + 5, and the differential is (adjusted - rating) x 113 / slope.
 */
import type {
  QualifyingRoundInput,
  QualifyingRoundPreview,
} from '../../src/app/shared/qualifying-score.model';

export function qualifyingPreview(input: QualifyingRoundInput): QualifyingRoundPreview {
  const holes = input.holes.map((hole, i) => {
    const max_score = hole.par + 5;
    return {
      number: i + 1,
      par: hole.par,
      gross_score: hole.gross_score,
      adjusted_gross_score: Math.min(hole.gross_score, max_score),
      max_score,
    };
  });
  const sum = (key: 'par' | 'gross_score' | 'adjusted_gross_score') =>
    holes.reduce((total, hole) => total + hole[key], 0);
  const adjusted = sum('adjusted_gross_score');
  return {
    golfer_id: input.golfer_id,
    year: Number(input.date_played.slice(0, 4)),
    date_played: input.date_played,
    tee_par: sum('par'),
    gross_score: sum('gross_score'),
    adjusted_gross_score: adjusted,
    score_differential:
      Math.round((((adjusted - input.tee_rating) * 113) / input.tee_slope) * 10) / 10,
    holes,
  };
}
