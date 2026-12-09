import { holeScoreState, maxHoleScore } from './hole-score';

describe('hole score', () => {
  const hole = (gross_score: number | null, par = 4, handicap_strokes = 1) => ({
    gross_score: gross_score as number,
    par,
    handicap_strokes,
  });

  it('allows up to 2 x par + handicap strokes', () => {
    expect(maxHoleScore(hole(0, 4, 1))).toBe(9);
    expect(maxHoleScore(hole(0, 3, -1))).toBe(5);
  });

  it('is empty until a score is entered', () => {
    expect(holeScoreState(hole(0))).toBe('empty');
    expect(holeScoreState(hole(null))).toBe('empty');
  });

  it('is valid from 1 to the maximum', () => {
    expect(holeScoreState(hole(1))).toBe('valid');
    expect(holeScoreState(hole(9))).toBe('valid');
  });

  it('is out of range above the maximum, below zero or fractional below 1', () => {
    expect(holeScoreState(hole(10))).toBe('out-of-range');
    expect(holeScoreState(hole(-2))).toBe('out-of-range');
    expect(holeScoreState(hole(0.5))).toBe('out-of-range');
  });
});
