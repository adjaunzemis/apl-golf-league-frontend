import { computeHandicapStrokes, computePlayingHandicap } from './handicap';
import { maxHoleScore } from './scorecard/hole-score';
import playingHandicaps from 'src/app/testing/scoring-fixtures/playing_handicaps.json';
import holeHandicapStrokes from 'src/app/testing/scoring-fixtures/hole_handicap_strokes.json';
import maxHoleStrokes from 'src/app/testing/scoring-fixtures/max_hole_strokes.json';

/**
 * The frontend's handicap math against the backend's golden fixtures (backend #431): proof that
 * the API gives the same playing handicaps, strokes and limits before this code is deleted.
 */
describe('scoring rules match the backend golden fixtures', () => {
  it.each(playingHandicaps)(
    'playing handicap: index $handicap_index, rating $rating, slope $slope, par $par → $playing_handicap',
    (c) => {
      // A tee whose holes add up to the fixture's par
      const tee = { holes: [{ par: c.par }], rating: c.rating, slope: c.slope };
      const playingHandicap = computePlayingHandicap(
        { handicap_index: c.handicap_index ?? undefined },
        tee as never,
      );
      // + 0 turns Math.round's -0 (e.g. from -0.4) into 0
      expect(playingHandicap === undefined ? null : playingHandicap + 0).toBe(c.playing_handicap);
    },
  );

  it('handicap strokes on each hole', () => {
    const mismatches = holeHandicapStrokes.filter(
      (c) => computeHandicapStrokes(c.stroke_index, c.playing_handicap) !== c.handicap_strokes,
    );
    expect(holeHandicapStrokes.length).toBeGreaterThan(100);
    expect(mismatches).toEqual([]);
  });

  it.each(maxHoleStrokes)(
    'maximum strokes: par $par with $handicap_strokes strokes → $max_strokes',
    (c) => {
      expect(
        maxHoleScore({ par: c.par, handicap_strokes: c.handicap_strokes, gross_score: 0 }),
      ).toBe(c.max_strokes);
    },
  );
});
