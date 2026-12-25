import { GolferStatisticsScoring } from 'src/app/shared/golfer.model';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';

export interface ScoreMixPart {
  label: string;
  count: number;
  /** A CSS color, from the theme. */
  color: string;
}

/** A season's holes by result, for the score mix bar: birdies or better, pars, bogeys, double+. */
export function scoreMix(scoring: GolferStatisticsScoring): ScoreMixPart[] {
  return [
    {
      label: 'Birdies',
      count: scoring.num_aces + scoring.num_albatrosses + scoring.num_eagles + scoring.num_birdies,
      color: 'var(--p-primary-color)',
    },
    { label: 'Pars', count: scoring.num_pars, color: 'var(--p-surface-500)' },
    { label: 'Bogeys', count: scoring.num_bogeys, color: 'var(--p-surface-400)' },
    {
      label: 'Double+',
      count: scoring.num_double_bogeys + scoring.num_others,
      color: 'var(--p-surface-300)',
    },
  ];
}

/** "+6.0", "-1.5" or "E": a score against par, to one decimal. */
export function toPar(value: number): string {
  if (Math.abs(value) < 0.05) {
    return 'E';
  }
  return (value > 0 ? '+' : '') + value.toFixed(1);
}

/** The handicap chart in words, for screen readers. */
export function handicapTrendSummary(record: readonly ScoringRecordRound[]): string {
  if (record.length === 0) {
    return 'No rounds for the handicap this season.';
  }
  const indexes = record
    .map((r) => r.handicap_index)
    .filter((i): i is number => typeof i === 'number');
  const differentials = record.map((r) => r.score_differential);
  const parts = [`${record.length} ${record.length === 1 ? 'round' : 'rounds'}`];
  if (indexes.length > 0) {
    const first = indexes[0].toFixed(1);
    const last = indexes[indexes.length - 1].toFixed(1);
    parts.push(
      first === last ? `handicap index ${last}` : `handicap index from ${first} to ${last}`,
    );
  }
  const low = Math.min(...differentials).toFixed(1);
  const high = Math.max(...differentials).toFixed(1);
  parts.push(low === high ? `differential ${low}` : `differentials from ${low} to ${high}`);
  return `Handicap trend: ${parts.join(', ')}.`;
}
