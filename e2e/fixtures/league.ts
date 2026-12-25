/**
 * A small synthetic league for the visual tests: one 9-hole course, one flight
 * of 4 teams (6 weeks played as of NOW), one tournament, and their golfers.
 * Names and contact details are made up. Everything is typed against the
 * app's models, so a model change that breaks the fixtures fails
 * `npm run e2e:typecheck`.
 */
import type { Course } from '../../src/app/shared/course.model';
import type { DivisionData } from '../../src/app/shared/division.model';
import type {
  FlightData,
  FlightGolfer,
  FlightInfo,
  FlightStandings,
  FlightStatistics,
  FlightTeam,
  FlightFreeAgentGolfer,
} from '../../src/app/shared/flight.model';
import { FreeAgentCadence } from '../../src/app/shared/free-agent.model';
import {
  GolferAffiliation,
  type Golfer,
  type GolferData,
  type GolferStatistics,
  type TeamGolferData,
} from '../../src/app/shared/golfer.model';
import type { ScoringRecordRound } from '../../src/app/shared/handicap.model';
import type { HoleResultData } from '../../src/app/shared/hole-result.model';
import type {
  MatchData,
  MatchHoleResult,
  MatchSummary,
  MatchWinner,
} from '../../src/app/shared/match.model';
import { Committee, type Officer } from '../../src/app/shared/officer.model';
import type {
  LeagueDues,
  LeagueDuesPaymentData,
  TournamentEntryFeePaymentData,
} from '../../src/app/shared/payment.model';
import type { RoundData, RoundSummary } from '../../src/app/shared/round.model';
import type { Season } from '../../src/app/shared/season.model';
import type { TeamData, TournamentTeamData } from '../../src/app/shared/team.model';
import type { Tee } from '../../src/app/shared/tee.model';
import type {
  TournamentData,
  TournamentFreeAgentGolfer,
  TournamentInfo,
  TournamentStandings,
  TournamentStatistics,
  TournamentTeam,
} from '../../src/app/shared/tournament.model';

export const YEAR = 2026;

/** The app's own logo (under src/assets), standing in for flight and tournament logos. */
const LOGO = 'apl_golf_logo.png';

export const seasons: Season[] = [
  { year: 2026, is_active: true },
  { year: 2025, is_active: false },
];

// ── Course ──────────────────────────────────────────────────────────────────

const PARS = [4, 4, 3, 5, 4, 4, 3, 4, 5];
const STROKE_INDEX = [3, 7, 9, 1, 5, 4, 8, 6, 2];
const YARDS_WHITE = [365, 342, 155, 512, 388, 351, 172, 330, 498];
const YARDS_RED = [300, 285, 120, 430, 320, 290, 130, 275, 410];

function tee(
  id: number,
  name: string,
  color: string,
  gender: string,
  rating: number,
  slope: number,
  yards: number[],
): Tee {
  return {
    id,
    track_id: 1,
    name,
    color,
    gender,
    rating,
    slope,
    holes: PARS.map((par, i) => ({
      id: id * 100 + i + 1,
      tee_id: id,
      number: i + 1,
      par,
      stroke_index: STROKE_INDEX[i],
      yardage: yards[i],
    })),
  };
}

export const whiteTee = tee(1, 'White', 'White', "Men's", 35.4, 124, YARDS_WHITE);
export const redTee = tee(2, 'Red', 'Red', "Ladies'", 35.9, 121, YARDS_RED);

export const course: Course = {
  id: 1,
  name: 'Pine Hollow Golf Course',
  year: YEAR,
  address: '100 Fairway Lane, Columbia, MD',
  phone: '555-0100',
  website: 'https://example.com/pine-hollow',
  tracks: [{ id: 1, course_id: 1, name: 'Front', tees: [whiteTee, redTee] }],
};

// ── Golfers ─────────────────────────────────────────────────────────────────

interface GolferSeed {
  id: number;
  name: string;
  affiliation: GolferAffiliation;
  handicap: number;
  ladies?: boolean;
}

const golferSeeds: GolferSeed[] = [
  { id: 1, name: 'Alex Carter', affiliation: GolferAffiliation.APL_EMPLOYEE, handicap: 8.4 },
  {
    id: 2,
    name: 'Blair Nguyen',
    affiliation: GolferAffiliation.APL_EMPLOYEE,
    handicap: 14.2,
    ladies: true,
  },
  { id: 3, name: 'Casey Morgan', affiliation: GolferAffiliation.APL_RETIREE, handicap: 11.7 },
  {
    id: 4,
    name: 'Dana Patel',
    affiliation: GolferAffiliation.APL_EMPLOYEE,
    handicap: 19.5,
    ladies: true,
  },
  { id: 5, name: 'Emery Brooks', affiliation: GolferAffiliation.APL_FAMILY, handicap: 6.1 },
  { id: 6, name: 'Finley Reyes', affiliation: GolferAffiliation.APL_EMPLOYEE, handicap: 22.3 },
  { id: 7, name: 'Gray Sullivan', affiliation: GolferAffiliation.NON_APL_EMPLOYEE, handicap: 9.9 },
  {
    id: 8,
    name: 'Harper Kim',
    affiliation: GolferAffiliation.APL_EMPLOYEE,
    handicap: 16.8,
    ladies: true,
  },
  { id: 9, name: 'Indigo Shaw', affiliation: GolferAffiliation.APL_RETIREE, handicap: 12.5 },
  { id: 10, name: 'Jordan Ellis', affiliation: GolferAffiliation.APL_EMPLOYEE, handicap: 4.6 },
  // Past golfers, on no team this season: the golfer list's inactive ones (#407)
  { id: 11, name: 'Avery Stone', affiliation: GolferAffiliation.APL_FAMILY, handicap: 16.0 },
  { id: 12, name: 'Frankie Dale', affiliation: GolferAffiliation.NON_APL_EMPLOYEE, handicap: 18.7 },
];

const email = (name: string) => `${name.toLowerCase().replace(/ /g, '.')}@example.com`;

export const golfers: Golfer[] = golferSeeds.map((g) => ({
  id: g.id,
  name: g.name,
  affiliation: g.affiliation,
  email: email(g.name),
  phone: `555-01${String(g.id).padStart(2, '0')}`,
  handicap_index: g.handicap,
  // Most updated this week; every fifth golfer last season
  handicap_index_updated: Date.parse(
    g.id % 5 ? '2026-06-11T12:00:00-04:00' : '2025-09-18T12:00:00-04:00',
  ),
}));

const seed = (id: number) => golferSeeds.find((g) => g.id === id)!;

/** The golfer list for a season (backend #485): this season's golfers are on teams. */
export function golferList(year: string | null): Golfer[] {
  const thisSeason = !year || +year === 2026;
  return golfers.map((golfer) => ({ ...golfer, active: thisSeason && golfer.id <= 10 }));
}

// ── Divisions ───────────────────────────────────────────────────────────────

function division(
  id: number,
  name: string,
  t: Tee,
  owner: { flight_id?: number; tournament_id?: number },
): DivisionData {
  return {
    id,
    ...owner,
    name,
    gender: t.gender,
    primary_track_id: 1,
    primary_track_name: 'Front',
    primary_tee_id: t.id,
    primary_tee_name: t.name,
    primary_tee_par: 36,
    primary_tee_rating: t.rating,
    primary_tee_slope: t.slope,
    secondary_track_id: 1,
    secondary_track_name: 'Front',
    secondary_tee_par: 36,
    secondary_tee_id: t.id,
    secondary_tee_name: t.name,
    secondary_tee_rating: t.rating,
    secondary_tee_slope: t.slope,
  };
}

export const flightDivisions = [
  division(1, 'Middle', whiteTee, { flight_id: 1 }),
  division(2, 'Forward', redTee, { flight_id: 1 }),
];
export const tournamentDivisions = [
  division(3, 'Middle', whiteTee, { tournament_id: 1 }),
  division(4, 'Forward', redTee, { tournament_id: 1 }),
];

// ── Rounds ──────────────────────────────────────────────────────────────────

const playingHandicap = (index: number, t: Tee) =>
  Math.round((index * t.slope) / 113 / 2 + (t.rating - 36));

/** A deterministic 9-hole round: `offsets` are strokes over par per hole. */
function round(
  roundId: number,
  golferId: number,
  offsets: number[],
  extra: { match_id?: number; team_id?: number; team_name?: string; date: Date; type?: string },
): RoundData {
  const g = seed(golferId);
  const t = g.ladies ? redTee : whiteTee;
  const handicap = playingHandicap(g.handicap, t);
  const holes: HoleResultData[] = t.holes.map((hole, i) => {
    const strokes = Math.floor(handicap / 9) + (hole.stroke_index <= handicap % 9 ? 1 : 0);
    const gross = hole.par + offsets[i % offsets.length];
    const adjusted = Math.min(gross, hole.par + 2 + strokes);
    return {
      hole_result_id: roundId * 100 + hole.number,
      round_id: roundId,
      tee_id: t.id,
      hole_id: hole.id,
      number: hole.number,
      par: hole.par,
      yardage: hole.yardage,
      stroke_index: hole.stroke_index,
      handicap_strokes: strokes,
      gross_score: gross,
      adjusted_gross_score: adjusted,
      net_score: gross - strokes,
    };
  });
  const sum = (k: 'gross_score' | 'adjusted_gross_score' | 'net_score') =>
    holes.reduce((total, h) => total + h[k], 0);
  return {
    round_id: roundId,
    match_id: extra.match_id,
    team_id: extra.team_id,
    team_name: extra.team_name,
    date_played: extra.date,
    round_type: extra.type ?? 'Flight',
    golfer_id: g.id,
    golfer_name: g.name,
    golfer_playing_handicap: handicap,
    course_id: course.id,
    course_name: course.name,
    track_id: 1,
    track_name: 'Front',
    tee_id: t.id,
    tee_name: t.name,
    tee_gender: t.gender,
    tee_rating: t.rating,
    tee_slope: t.slope,
    tee_par: 36,
    tee_color: t.color,
    gross_score: sum('gross_score'),
    adjusted_gross_score: sum('adjusted_gross_score'),
    net_score: sum('net_score'),
    holes,
  };
}

// Score patterns (strokes over par by hole), cycled per golfer and week, so
// scorecards show birdies, pars, bogeys and doubles.
const PATTERNS = [
  [0, 1, 0, -1, 1, 0, 2, 0, 1],
  [1, 2, 0, 1, 1, 3, 0, 1, 2],
  [0, 0, 1, 1, -1, 1, 0, 2, 0],
  [2, 1, 1, 2, 0, 1, 1, 3, 1],
];

// ── Flight ──────────────────────────────────────────────────────────────────

export const FLIGHT_START = new Date('2026-05-04T00:00:00-04:00');
const weekDate = (week: number) => new Date(FLIGHT_START.getTime() + (week - 1) * 7 * 86400000);
const FLIGHT_WEEKS = 16;
const PLAYED_WEEKS = 6;

const teamSeeds = [
  { id: 1, name: 'Birdie Hunters', golfers: [1, 2] },
  { id: 2, name: 'Sand Savers', golfers: [3, 4] },
  { id: 3, name: 'Fairway Finders', golfers: [5, 6] },
  { id: 4, name: 'Pin Seekers', golfers: [7, 8] },
];

function teamGolfer(
  teamId: number,
  golferId: number,
  i: number,
  extra: Partial<TeamGolferData>,
): TeamGolferData {
  const g = seed(golferId);
  return {
    team_id: teamId,
    golfer_id: g.id,
    golfer_name: g.name,
    golfer_email: email(g.name),
    division_id: g.ladies ? 2 : 1,
    division_name: g.ladies ? 'Forward' : 'Middle',
    team_name: teamSeeds.find((t) => t.id === teamId)?.name ?? `Team ${teamId}`,
    year: YEAR,
    role: i === 0 ? 'Captain' : 'Player',
    handicap_index: g.handicap,
    handicap_index_updated: 0,
    ...extra,
  };
}

// Round robin of 4 teams: 3 pairings, repeated over the season
const PAIRINGS = [
  [
    [1, 2],
    [3, 4],
  ],
  [
    [1, 3],
    [2, 4],
  ],
  [
    [1, 4],
    [2, 3],
  ],
];

const teamName = (id: number) => teamSeeds.find((t) => t.id === id)!.name;

/**
 * The API's hole results for a fixture match (backend #435): the team with the higher total
 * playing handicap gets the difference as strokes, spread over the nine's stroke indexes.
 */
function holeResults(home: RoundData[], away: RoundData[]): MatchHoleResult[] {
  const total = (rounds: RoundData[]) =>
    rounds.reduce((sum, r) => sum + (r.golfer_playing_handicap ?? 0), 0);
  const difference = total(home) - total(away);
  return home[0].holes.map((hole, i) => {
    const index = Math.ceil(hole.stroke_index / 2); // 1-9 on a nine
    const strokes =
      Math.floor(Math.abs(difference) / 9) + (index <= Math.abs(difference) % 9 ? 1 : 0);
    const homeStrokes = difference > 0 ? strokes : 0;
    const awayStrokes = difference < 0 ? strokes : 0;
    const gross = (rounds: RoundData[]) =>
      rounds.reduce((sum, r) => sum + r.holes[i].gross_score, 0);
    const homeNet = gross(home) - homeStrokes;
    const awayNet = gross(away) - awayStrokes;
    return {
      home_team_gross_score: gross(home),
      home_team_net_score: homeNet,
      home_team_handicap_strokes: homeStrokes,
      away_team_gross_score: gross(away),
      away_team_net_score: awayNet,
      away_team_handicap_strokes: awayStrokes,
      winner: homeNet < awayNet ? 'Home' : homeNet > awayNet ? 'Away' : 'Tie',
    };
  });
}

export const matchSummaries: MatchSummary[] = [];
export const matches: MatchData[] = [];
let nextRoundId = 1;
for (let week = 1; week <= FLIGHT_WEEKS; week++) {
  for (const [home, away] of PAIRINGS[(week - 1) % PAIRINGS.length]) {
    const matchId = matchSummaries.length + 1;
    const played = week <= PLAYED_WEEKS;
    const homeScore = played ? [7, 5.5, 4, 3, 6.5, 2][(matchId + week) % 6] : null;
    const summary: MatchSummary = {
      match_id: matchId,
      home_team_id: home,
      home_team_name: teamName(home),
      away_team_id: away,
      away_team_name: teamName(away),
      flight_name: 'Monday Flight',
      week,
      home_score: homeScore,
      away_score: homeScore === null ? null : 11 - homeScore,
    };
    matchSummaries.push(summary);
    if (played) {
      const rounds = [home, away].flatMap((teamId) =>
        teamSeeds
          .find((t) => t.id === teamId)!
          .golfers.map((golferId) =>
            round(nextRoundId++, golferId, PATTERNS[(golferId + week) % PATTERNS.length], {
              match_id: matchId,
              team_id: teamId,
              team_name: teamName(teamId),
              date: weekDate(week),
            }),
          ),
      );
      const homeScore = summary.home_score!;
      const awayScore = summary.away_score!;
      // The winner has more points (backend #435)
      const winner: MatchWinner =
        homeScore > awayScore ? 'Home' : homeScore < awayScore ? 'Away' : 'Tie';
      matches.push({
        ...summary,
        home_score: homeScore,
        away_score: awayScore,
        rounds,
        hole_results: holeResults(
          rounds.filter((r) => r.team_id === home),
          rounds.filter((r) => r.team_id === away),
        ),
        winner,
        winner_team_id: winner === 'Home' ? home : winner === 'Away' ? away : null,
      });
    }
  }
}

export const flightTeamsData: TeamData[] = teamSeeds.map((t) => ({
  id: t.id,
  flight_id: 1,
  name: t.name,
  year: YEAR,
  golfers: t.golfers.map((id, i) =>
    teamGolfer(t.id, id, i, { flight_id: 1, flight_name: 'Monday Flight' }),
  ),
  matches: matches.filter((m) => m.home_team_id === t.id || m.away_team_id === t.id),
}));

export const flightData: FlightData = {
  id: 1,
  year: YEAR,
  name: 'Monday Flight',
  course_id: course.id,
  course: course.name,
  logo_url: LOGO,
  secretary: 'Indigo Shaw',
  secretary_email: email('Indigo Shaw'),
  secretary_phone: '555-0109',
  signup_start_date: new Date('2026-03-01T00:00:00-05:00'),
  signup_stop_date: new Date('2026-04-15T00:00:00-04:00'),
  start_date: FLIGHT_START,
  weeks: FLIGHT_WEEKS,
  tee_times: '4:30 PM - 5:30 PM',
  divisions: flightDivisions,
  teams: flightTeamsData,
  matches: matchSummaries,
};

const flightInfoOf = (f: {
  id: number;
  name: string;
  num_teams: number;
  secretary: string;
}): FlightInfo => ({
  ...f,
  year: YEAR,
  logo_url: LOGO,
  course: course.name,
  address: course.address,
  phone: course.phone,
  secretary_email: email(f.secretary),
  secretary_phone: '555-0109',
  signup_start_date: flightData.signup_start_date,
  signup_stop_date: flightData.signup_stop_date,
  start_date: FLIGHT_START,
  weeks: FLIGHT_WEEKS,
  tee_times: flightData.tee_times,
  is_playoff: false,
});

export const flightInfo = flightInfoOf({
  id: 1,
  name: 'Monday Flight',
  num_teams: 4,
  secretary: 'Indigo Shaw',
});
export const flights: FlightInfo[] = [
  flightInfo,
  flightInfoOf({ id: 2, name: 'Wednesday Flight', num_teams: 6, secretary: 'Jordan Ellis' }),
  flightInfoOf({ id: 3, name: 'Thursday Flight', num_teams: 5, secretary: 'Casey Morgan' }),
];

const flightGolfer = (golferId: number, role: string): FlightGolfer => {
  const g = seed(golferId);
  return {
    golfer_id: g.id,
    name: g.name,
    role,
    division: g.ladies ? 'Forward' : 'Middle',
    handicap_index: g.handicap,
    email: email(g.name),
  };
};

export const flightTeams: FlightTeam[] = teamSeeds.map((t) => ({
  flight_id: 1,
  team_id: t.id,
  name: t.name,
  golfers: t.golfers.map((id, i) => flightGolfer(id, i === 0 ? 'Captain' : 'Player')),
}));

export const flightSubstitutes: FlightGolfer[] = [flightGolfer(9, 'Substitute')];
export const flightFreeAgents: FlightFreeAgentGolfer[] = [
  { ...flightGolfer(10, 'Free Agent'), cadence: FreeAgentCadence.BIWEEKLY },
];

export const flightStandings: FlightStandings = {
  flight_id: 1,
  teams: teamSeeds
    .map((t) => {
      const played = matchSummaries.filter(
        (m) => m.home_score !== null && (m.home_team_id === t.id || m.away_team_id === t.id),
      );
      const points = played.reduce(
        (total, m) => total + (m.home_team_id === t.id ? m.home_score! : m.away_score!),
        0,
      );
      return {
        team_id: t.id,
        team_name: t.name,
        points_won: points,
        matches_played: played.length,
      };
    })
    .sort((a, b) => b.points_won - a.points_won)
    .map((t, i) => ({
      ...t,
      avg_points: Math.round((t.points_won / t.matches_played) * 100) / 100,
      position: String(i + 1),
    })),
};

function statistics(golferId: number): GolferStatistics {
  const g = seed(golferId);
  const scoring = (offset: number) => ({
    avg_score: 36 + offset,
    avg_score_to_par: offset,
    avg_par_3_score: 3 + offset / 9,
    avg_par_4_score: 4 + offset / 9,
    avg_par_5_score: 5 + offset / 9,
    num_aces: 0,
    num_albatrosses: 0,
    num_eagles: 0,
    num_birdies: golferId % 3,
    num_pars: 20 - golferId,
    num_bogeys: 18 + golferId,
    num_double_bogeys: golferId,
    num_others: golferId % 2,
  });
  return {
    golfer_id: g.id,
    golfer_name: g.name,
    num_rounds: PLAYED_WEEKS,
    num_holes: PLAYED_WEEKS * 9,
    num_par_3_holes: PLAYED_WEEKS * 2,
    num_par_4_holes: PLAYED_WEEKS * 5,
    num_par_5_holes: PLAYED_WEEKS * 2,
    gross_scoring: scoring(Math.round(g.handicap / 2 + 2)),
    net_scoring: scoring(1),
  };
}

export const flightStatistics: FlightStatistics = {
  flight_id: 1,
  golfers: teamSeeds.flatMap((t) =>
    t.golfers.map((id, i) => ({
      ...statistics(id),
      golfer_team_id: t.id,
      golfer_team_role: i === 0 ? 'Captain' : 'Player',
      num_matches: PLAYED_WEEKS,
      points_won: 30 - id,
      avg_points_won: Math.round(((30 - id) / PLAYED_WEEKS) * 100) / 100,
    })),
  ),
};

// ── Tournament ──────────────────────────────────────────────────────────────

const TOURNAMENT_DATE = new Date('2026-06-06T08:00:00-04:00');
const tournamentTeamSeeds = [
  { id: 11, name: 'The Long Hitters', golfers: [1, 5] },
  { id: 12, name: 'Short Game Society', golfers: [3, 9] },
  { id: 13, name: 'Weekend Hackers', golfers: [7, 10] },
];

const tournamentRounds = (teamId: number, golferIds: number[], name: string) =>
  golferIds.map((golferId) =>
    round(500 + teamId * 10 + golferId, golferId, PATTERNS[(golferId + teamId) % PATTERNS.length], {
      team_id: teamId,
      team_name: name,
      date: TOURNAMENT_DATE,
      type: 'Tournament',
    }),
  );

export const tournamentInfo: TournamentInfo = {
  id: 1,
  year: YEAR,
  name: 'Spring Classic',
  date: TOURNAMENT_DATE,
  course: course.name,
  address: course.address,
  phone: course.phone,
  logo_url: LOGO,
  secretary: 'Jordan Ellis',
  secretary_email: email('Jordan Ellis'),
  signup_start_date: new Date('2026-04-01T00:00:00-04:00'),
  signup_stop_date: new Date('2026-05-29T00:00:00-04:00'),
  members_entry_fee: 25,
  non_members_entry_fee: 35,
  shotgun: true,
  strokeplay: false,
  bestball: 1,
  scramble: false,
  shamble: false,
  ryder_cup: false,
  individual: false,
  chachacha: false,
  num_teams: tournamentTeamSeeds.length,
};

export const tournaments: TournamentInfo[] = [
  tournamentInfo,
  {
    ...tournamentInfo,
    id: 2,
    name: 'Summer Scramble',
    date: new Date('2026-07-18T08:00:00-04:00'),
    signup_start_date: new Date('2026-06-01T00:00:00-04:00'),
    signup_stop_date: new Date('2026-07-10T00:00:00-04:00'),
    bestball: 0,
    scramble: true,
    num_teams: 0,
  },
];

export const tournamentTeamsData: TournamentTeamData[] = tournamentTeamSeeds.map((t) => ({
  id: t.id,
  name: t.name,
  year: YEAR,
  tournament_id: 1,
  golfers: t.golfers.map((id, i) =>
    teamGolfer(t.id, id, i, {
      team_name: t.name,
      division_id: seed(id).ladies ? 4 : 3,
      tournament_id: 1,
      tournament_name: 'Spring Classic',
    }),
  ),
  rounds: tournamentRounds(t.id, t.golfers, t.name),
}));

export const tournamentData: TournamentData = {
  ...tournamentInfo,
  course_id: course.id,
  divisions: tournamentDivisions,
  teams: tournamentTeamsData,
};

/** The Summer Scramble, before it's played: a team with no rounds yet, for score entry. */
export const scrambleTournamentData: TournamentData = {
  ...tournaments[1],
  course_id: course.id,
  divisions: tournamentDivisions,
  teams: [
    {
      id: 21,
      name: 'Fairway Friends',
      year: YEAR,
      tournament_id: 2,
      golfers: [2, 4].map((id, i) =>
        teamGolfer(21, id, i, {
          team_name: 'Fairway Friends',
          division_id: seed(id).ladies ? 4 : 3,
          tournament_id: 2,
          tournament_name: 'Summer Scramble',
        }),
      ),
      rounds: [],
    },
  ],
};

export const tournamentTeams: TournamentTeam[] = tournamentTeamSeeds.map((t) => ({
  tournament_id: 1,
  team_id: t.id,
  name: t.name,
  golfers: t.golfers.map((id, i) => flightGolfer(id, i === 0 ? 'Captain' : 'Player')),
  rounds: tournamentRounds(t.id, t.golfers, t.name),
}));

export const tournamentFreeAgents: TournamentFreeAgentGolfer[] = [
  flightGolfer(10, 'Free Agent'),
  flightGolfer(6, 'Free Agent'),
];

export const tournamentStandings: TournamentStandings = {
  tournament_id: 1,
  teams: tournamentTeamSeeds
    .map((t) => {
      // Best ball: the team's lowest score on each hole, as on its scorecard
      const rounds = tournamentRounds(t.id, t.golfers, t.name);
      const best = (key: 'gross_score' | 'net_score') =>
        rounds[0].holes.reduce((s, _, i) => s + Math.min(...rounds.map((r) => r.holes[i][key])), 0);
      return {
        team_id: t.id,
        team_name: t.name,
        gross_score: best('gross_score'),
        net_score: best('net_score'),
      };
    })
    .sort((a, b) => a.net_score - b.net_score)
    .map((t, i) => ({ ...t, position: String(i + 1) })),
  golfers: tournamentTeamSeeds
    .flatMap((t) => tournamentRounds(t.id, t.golfers, t.name))
    .sort((a, b) => a.net_score - b.net_score)
    .map((r, i) => ({
      golfer_id: r.golfer_id,
      golfer_name: r.golfer_name,
      golfer_playing_handicap: r.golfer_playing_handicap ?? 0,
      gross_score: r.gross_score,
      net_score: r.net_score,
      position: String(i + 1),
    })),
};

export const tournamentStatistics: TournamentStatistics = {
  tournament_id: 1,
  golfers: tournamentTeamSeeds.flatMap((t) =>
    t.golfers.map((id, i) => ({
      ...statistics(id),
      num_rounds: 1,
      num_holes: 9,
      golfer_team_id: t.id,
      golfer_team_role: i === 0 ? 'Captain' : 'Player',
    })),
  ),
};

// ── Golfer home ─────────────────────────────────────────────────────────────

/** Rounds played by a golfer this season (flight and tournament). */
export function golferRounds(golferId: number): RoundData[] {
  return [
    ...matches.flatMap((m) => m.rounds.filter((r) => r.golfer_id === golferId)),
    ...tournamentTeamsData.flatMap((t) => (t.rounds ?? []).filter((r) => r.golfer_id === golferId)),
  ].sort((a, b) => new Date(b.date_played).getTime() - new Date(a.date_played).getTime());
}

const roundSummary = (r: RoundData): RoundSummary => ({
  round_id: r.round_id,
  date_played: r.date_played,
  round_type: r.round_type,
  golfer_name: r.golfer_name,
  golfer_playing_handicap: r.golfer_playing_handicap ?? 0,
  course_name: r.course_name,
  track_name: r.track_name,
  tee_name: r.tee_name,
  tee_gender: r.tee_gender,
  tee_par: r.tee_par,
  tee_rating: r.tee_rating,
  tee_slope: r.tee_slope,
  gross_score: r.gross_score,
  adjusted_gross_score: r.adjusted_gross_score,
  net_score: r.net_score,
  score_differential:
    Math.round((113 / r.tee_slope) * (r.adjusted_gross_score - r.tee_rating) * 10) / 10,
});

export function golferTeams(golferId: number): TeamGolferData[] {
  return [
    ...flightTeamsData.flatMap((t) => t.golfers.filter((g) => g.golfer_id === golferId)),
    ...tournamentTeamsData.flatMap((t) => t.golfers.filter((g) => g.golfer_id === golferId)),
  ];
}

export function golferData(golferId: number): GolferData {
  const g = golfers.find((x) => x.id === golferId) ?? golfers[0];
  const rounds = golferRounds(g.id).map(roundSummary);
  return {
    golfer_id: g.id,
    name: g.name,
    affiliation: g.affiliation,
    email: g.email,
    phone: g.phone,
    member_since: 2019,
    team_golfer_data: golferTeams(g.id),
    handicap_index: g.handicap_index,
    handicap_index_updated: '2026-06-01',
    handicap_index_data: {
      active_date: new Date('2026-06-01T00:00:00-04:00'),
      active_handicap_index: g.handicap_index,
      active_rounds: rounds.slice(2),
      pending_handicap_index: (g.handicap_index ?? 0) - 0.3,
      pending_rounds: rounds,
    },
  };
}

export function golferStatistics(golferId: number): GolferStatistics {
  return statistics(golfers.some((g) => g.id === golferId) ? golferId : 1);
}

/** The golfer's handicap scoring record: their rounds, oldest first. */
export function scoringRecord(golferId: number): ScoringRecordRound[] {
  const g = seed(golfers.some((x) => x.id === golferId) ? golferId : 1);
  return golferRounds(g.id)
    .reverse()
    .map((r, i) => ({
      golfer_id: g.id,
      golfer_name: g.name,
      round_id: r.round_id,
      date_played: r.date_played,
      round_type: r.round_type,
      scoring_type: '9-Hole',
      course_name: r.course_name,
      track_name: r.track_name,
      tee_name: r.tee_name,
      tee_par: r.tee_par,
      tee_rating: r.tee_rating,
      tee_slope: r.tee_slope,
      playing_handicap: r.golfer_playing_handicap ?? null,
      gross_score: r.gross_score,
      adjusted_gross_score: r.adjusted_gross_score,
      net_score: r.net_score,
      score_differential: roundSummary(r).score_differential,
      handicap_index: Math.round((g.handicap + 0.4 - i * 0.1) * 10) / 10,
    }));
}

// ── Officers and payments ───────────────────────────────────────────────────

export const officers: Officer[] = [
  {
    id: 1,
    golfer_id: 10,
    name: 'Jordan Ellis',
    year: YEAR,
    committee: Committee.LEAGUE,
    role: 'President',
    email: email('Jordan Ellis'),
  },
  {
    id: 2,
    golfer_id: 3,
    name: 'Casey Morgan',
    year: YEAR,
    committee: Committee.LEAGUE,
    role: 'Vice President',
    email: email('Casey Morgan'),
  },
  {
    id: 3,
    golfer_id: 9,
    name: 'Indigo Shaw',
    year: YEAR,
    committee: Committee.LEAGUE,
    role: 'Treasurer',
    email: email('Indigo Shaw'),
  },
  {
    id: 4,
    golfer_id: 2,
    name: 'Blair Nguyen',
    year: YEAR,
    committee: Committee.RULES,
    role: 'Chair',
    email: email('Blair Nguyen'),
  },
  {
    id: 5,
    golfer_id: 7,
    name: 'Gray Sullivan',
    year: YEAR,
    committee: Committee.TOURNAMENT,
    role: 'Chair',
    email: email('Gray Sullivan'),
  },
];

export const leagueDues: LeagueDues[] = [
  { id: 1, year: YEAR, type: 'Flight Dues', amount: 40 },
  { id: 2, year: YEAR, type: 'Tournament-Only Dues', amount: 20 },
  { id: 3, year: YEAR, type: 'Senior Discount Dues', amount: 30 },
];

export const duesPayments: LeagueDuesPaymentData[] = golfers.slice(0, 8).map((g, i) => ({
  id: i + 1,
  golfer_id: g.id,
  golfer_name: g.name,
  golfer_email: g.email ?? '',
  year: YEAR,
  type: 'Flight Dues',
  amount_due: 40,
  amount_paid: i % 3 === 2 ? 0 : 40,
  is_paid: i % 3 !== 2,
  linked_payment_id: i % 3 === 2 ? 0 : 1000 + i,
  method: i % 3 === 2 ? '' : i % 2 ? 'PayPal' : 'Cash',
  comment: '',
}));

export const entryFeePayments: TournamentEntryFeePaymentData[] = tournamentTeamSeeds
  .flatMap((t) => t.golfers)
  .map((golferId, i) => {
    const g = seed(golferId);
    return {
      id: i + 1,
      golfer_id: g.id,
      golfer_name: g.name,
      golfer_email: email(g.name),
      year: YEAR,
      tournament_id: 1,
      type: g.affiliation === GolferAffiliation.NON_APL_EMPLOYEE ? 'Non-Member Fee' : 'Member Fee',
      amount_due: g.affiliation === GolferAffiliation.NON_APL_EMPLOYEE ? 35 : 25,
      amount_paid: i === 1 ? 0 : 25,
      is_paid: i !== 1,
      linked_payment_id: i === 1 ? 0 : 2000 + i,
      method: i === 1 ? '' : 'PayPal',
      comment: '',
    };
  });
