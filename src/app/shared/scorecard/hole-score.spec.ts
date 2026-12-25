import { holeScoreState } from './hole-score';

describe('hole score', () => {
  const hole = (gross_score: number | null, max_gross_score = 9) => ({
    gross_score: gross_score as number,
    max_gross_score,
  });

  it('is empty until a score is entered', () => {
    expect(holeScoreState(hole(0))).toBe('empty');
    expect(holeScoreState(hole(null))).toBe('empty');
  });

  it("is valid from 1 to the API's maximum", () => {
    expect(holeScoreState(hole(1))).toBe('valid');
    expect(holeScoreState(hole(9))).toBe('valid');
  });

  it("is out of range above the API's maximum, below zero or fractional below 1", () => {
    expect(holeScoreState(hole(10))).toBe('out-of-range');
    expect(holeScoreState(hole(-2))).toBe('out-of-range');
    expect(holeScoreState(hole(0.5))).toBe('out-of-range');
  });

  it('has no upper limit until the API gives one', () => {
    expect(holeScoreState({ gross_score: 15 })).toBe('valid');
    expect(holeScoreState({ gross_score: 0.5 })).toBe('out-of-range');
  });
});
