import { computeHandicapStrokes, computePlayingHandicap, computeTeePar } from './handicap';

const tee = (pars: number[], rating: number, slope: number) => ({
  holes: pars.map((par) => ({ par })) as { par: number }[],
  rating,
  slope,
});

describe('handicap', () => {
  describe('computeTeePar', () => {
    it('sums the hole pars', () => {
      expect(computeTeePar(tee([4, 3, 5, 4, 4, 3, 4, 5, 4], 0, 0) as never)).toBe(36);
    });
  });

  describe('computePlayingHandicap', () => {
    const nine = tee([4, 3, 5, 4, 4, 3, 4, 5, 4], 35.5, 125); // par 36

    it.each([
      // index, expected: round(index * 125/113 + (35.5 - 36))
      [1, 1], // 1.11 - 0.5 = 0.61
      [10, 11], // 11.06 - 0.5 = 10.56
      [18.4, 20], // 20.35 - 0.5 = 19.85
      [-2, -3], // -2.21 - 0.5 = -2.71 (plus handicap)
    ])('index %s → %s', (index, expected) => {
      expect(computePlayingHandicap({ handicap_index: index }, nine as never)).toBe(expected);
    });

    it('is undefined when the golfer has no handicap index', () => {
      expect(computePlayingHandicap({}, nine as never)).toBeUndefined();
    });
  });

  describe('computeHandicapStrokes', () => {
    const strokesFor = (playingHandicap: number | undefined) =>
      Array.from({ length: 18 }, (_, i) => computeHandicapStrokes(i + 1, playingHandicap));

    it('gives no strokes without a handicap', () => {
      expect(strokesFor(undefined)).toEqual(Array(18).fill(0));
      expect(strokesFor(0)).toEqual(Array(18).fill(0));
    });

    it('spreads 2 × handicap strokes from the hardest stroke index', () => {
      // handicap 4 → 8 strokes: one each on stroke indexes 1–8
      expect(strokesFor(4)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    });

    it('wraps past 18: handicap 9 → one stroke on every index', () => {
      expect(strokesFor(9)).toEqual(Array(18).fill(1));
    });

    it('wraps past 18: handicap 12 → two strokes on indexes 1–6, one elsewhere', () => {
      expect(strokesFor(12)).toEqual([2, 2, 2, 2, 2, 2, ...Array(12).fill(1)]);
    });

    it('gives strokes back on the easiest holes for a plus handicap', () => {
      // plus 2 → -4: −1 on the 4 easiest stroke indexes (15–18)
      expect(strokesFor(-2)).toEqual([...Array(14).fill(0), -1, -1, -1, -1]);
    });
  });
});
