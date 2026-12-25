/**
 * The synthetic league's highlights (backend #479), newest first as the API gives them. The
 * route filters them by the query's ids, as the API does.
 */
import type { Highlight } from '../../src/app/shared/highlight.model';
import { YEAR } from './league';

const base = {
  year: YEAR,
  source: 'Auto',
  message: null,
  hidden: false,
  created_at: '2026-06-09T00:00:00Z',
  flight_id: 1,
  flight_name: 'Monday Flight',
  tournament_id: null,
  tournament_name: null,
} as const;

/** The 8-team playoffs (large-league.ts): the 5 seed's upset, and the 1 seed's close win. */
const playoff = {
  ...base,
  flight_id: 103,
  flight_name: 'Tuesday Flight Playoffs',
  golfer_id: null,
  golfer_name: null,
} as const;

export const highlights: Highlight[] = [
  {
    ...playoff,
    id: 8,
    kind: 'Close Win',
    occurred_on: '2026-06-15',
    week: 2,
    team_id: 241,
    team_name: 'Birdie Hunters',
    details: {
      score: 6,
      opponent_score: 5,
      margin: 1,
      seed: 1,
      opponent_seed: 5,
      opponent_team_id: 245,
      opponent_name: 'Par Breakers',
      // Week 2 of the 3-week playoffs
      round: 'Semifinals',
    },
  },
  {
    ...playoff,
    id: 7,
    kind: 'Upset',
    occurred_on: '2026-06-08',
    week: 1,
    team_id: 245,
    team_name: 'Par Breakers',
    details: {
      score: 6.5,
      opponent_score: 4.5,
      margin: 2,
      seed: 5,
      opponent_seed: 4,
      opponent_team_id: 244,
      opponent_name: 'Pin Seekers',
    },
  },
  {
    ...base,
    id: 6,
    kind: 'Low Gross Round',
    occurred_on: '2026-06-08',
    week: 6,
    golfer_id: 5,
    golfer_name: 'Emery Brooks',
    team_id: 3,
    team_name: 'Fairway Finders',
    details: { gross_score: 39, par: 36, tied: 1 },
  },
  {
    ...base,
    id: 5,
    kind: 'Win Streak',
    occurred_on: '2026-06-08',
    week: 6,
    golfer_id: null,
    team_id: 4,
    team_name: 'Pin Seekers',
    details: { wins: 3, first_week: 4, last_week: 6 },
  },
  {
    ...base,
    id: 9,
    kind: 'Eagle',
    occurred_on: '2026-06-06',
    week: null,
    flight_id: null,
    flight_name: null,
    tournament_id: 1,
    tournament_name: 'Spring Classic',
    golfer_id: 3,
    golfer_name: 'Casey Morgan',
    team_id: 12,
    team_name: 'Short Game Society',
    details: { hole: 11, par: 5, gross_score: 3 },
  },
  {
    ...base,
    id: 4,
    kind: 'Kudos',
    source: 'Manual',
    occurred_on: '2026-06-02',
    week: null,
    golfer_id: null,
    team_id: null,
    message: 'Thanks to Sand Savers for running the week 5 cookout',
    details: {},
  },
  {
    ...base,
    id: 3,
    kind: 'Eagle',
    occurred_on: '2026-06-01',
    week: 5,
    golfer_id: 1,
    golfer_name: 'Alex Carter',
    team_id: 1,
    team_name: 'Birdie Hunters',
    details: { hole: 4, par: 5, gross_score: 3 },
  },
  {
    ...base,
    id: 2,
    kind: 'Low Net Round',
    occurred_on: '2026-05-25',
    week: 4,
    golfer_id: 3,
    golfer_name: 'Casey Morgan',
    team_id: 2,
    team_name: 'Sand Savers',
    details: { net_score: 33, par: 36, tied: 2 },
  },
  {
    ...base,
    id: 1,
    kind: 'Hole in One',
    occurred_on: '2026-05-11',
    week: 2,
    golfer_id: 7,
    golfer_name: 'Gray Sullivan',
    team_id: 4,
    team_name: 'Pin Seekers',
    details: { hole: 7, par: 3, gross_score: 1 },
  },
];

const FILTERS = ['year', 'golfer_id', 'team_id', 'flight_id', 'tournament_id'] as const;

export function findHighlights(query: URLSearchParams): Highlight[] {
  const found = highlights.filter(
    (h) =>
      (query.get('include_hidden') === 'true' || !h.hidden) &&
      FILTERS.every((key) => !query.has(key) || String(h[key]) === query.get(key)),
  );
  const limit = Number(query.get('limit')) || undefined;
  return found.slice(0, limit);
}
