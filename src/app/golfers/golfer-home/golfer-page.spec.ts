import { GolferStatisticsScoring } from 'src/app/shared/golfer.model';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';
import { handicapTrendSummary, scoreMix, toPar } from './golfer-page';

describe('golfer page helpers', () => {
  it('groups holes into birdies or better, pars, bogeys and double+', () => {
    const scoring = {
      num_aces: 1,
      num_albatrosses: 0,
      num_eagles: 1,
      num_birdies: 3,
      num_pars: 20,
      num_bogeys: 10,
      num_double_bogeys: 4,
      num_others: 2,
    } as GolferStatisticsScoring;
    expect(scoreMix(scoring).map((part) => [part.label, part.count])).toEqual([
      ['Birdies', 5],
      ['Pars', 20],
      ['Bogeys', 10],
      ['Double+', 6],
    ]);
  });

  it('writes scores against par', () => {
    expect(toPar(6)).toBe('+6.0');
    expect(toPar(-1.25)).toBe('-1.3');
    expect(toPar(0.01)).toBe('E');
  });

  it('describes the handicap chart in words', () => {
    const round = (index: number | null, diff: number) =>
      ({ handicap_index: index, score_differential: diff }) as ScoringRecordRound;
    expect(handicapTrendSummary([])).toBe('No rounds for the handicap this season.');
    expect(handicapTrendSummary([round(8.8, 4.2), round(8.4, 10.6)])).toBe(
      'Handicap trend: 2 rounds, handicap index from 8.8 to 8.4, differentials from 4.2 to 10.6.',
    );
    expect(handicapTrendSummary([round(null, 5)])).toBe(
      'Handicap trend: 1 round, differential 5.0.',
    );
  });
});
