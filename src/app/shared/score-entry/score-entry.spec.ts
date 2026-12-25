import { isOutOfRange, scoresLeftText, stepScore, typedScore } from './score-entry';

describe('score entry', () => {
  it('starts an empty hole at par with plus or minus, then steps by one, never below 1', () => {
    const hole = { par: 4, gross_score: 0 };
    stepScore(hole, -1);
    expect(hole.gross_score).toBe(4);
    stepScore(hole, 1);
    expect(hole.gross_score).toBe(5);
    hole.gross_score = 1;
    stepScore(hole, -1);
    expect(hole.gross_score).toBe(1);
  });

  it('reads a cleared box as no score yet', () => {
    expect(typedScore(null)).toBe(0);
    expect(typedScore('')).toBe(0);
    expect(typedScore('6')).toBe(6);
  });

  it("flags a score over the hole's maximum, but not an empty hole", () => {
    expect(isOutOfRange({ gross_score: 9, max_gross_score: 8 })).toBe(true);
    expect(isOutOfRange({ gross_score: 0, max_gross_score: 8 })).toBe(false);
    expect(isOutOfRange({ gross_score: 8, max_gross_score: 8 })).toBe(false);
  });

  it('counts the scores left', () => {
    expect(scoresLeftText(1)).toBe('1 score left');
    expect(scoresLeftText(16)).toBe('16 scores left');
  });
});
