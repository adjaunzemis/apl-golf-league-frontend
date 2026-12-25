/**
 * League-sized data for layout tests (#389): league.ts has one flight of 4
 * teams, but real flights have 5 to 12 teams and tournaments about 60 golfers.
 *
 * - Flight 101: 12 teams, one with 11 golfers, long names, a real course logo
 * - Flight 102: 5 teams, so one team has a bye each week
 * - Tournament 101: 15 teams of 4
 * - Tournament 102: 9 teams signed up and 3 free agents, before it's played
 *
 * Ids start at 100 so they never overlap league.ts. api.ts serves them through
 * `largeLeagueRoutes`. Names and results are made up.
 */
import type { DivisionData } from '../../src/app/shared/division.model';
import type {
  FlightGolfer,
  FlightInfo,
  FlightStandings,
  FlightStatistics,
  FlightTeam,
} from '../../src/app/shared/flight.model';
import type { GolferStatistics, TeamGolferData } from '../../src/app/shared/golfer.model';
import type { HoleResultData } from '../../src/app/shared/hole-result.model';
import type { MatchData, MatchSummary } from '../../src/app/shared/match.model';
import type { RoundData } from '../../src/app/shared/round.model';
import type { TeamData, TournamentTeamData } from '../../src/app/shared/team.model';
import type {
  TournamentFreeAgentGolfer,
  TournamentInfo,
  TournamentStandings,
  TournamentStatistics,
  TournamentTeam,
  TournamentTeamRound,
} from '../../src/app/shared/tournament.model';
import type { ApiRoute } from './api';
import {
  course,
  FLIGHT_START,
  flightDivisions,
  flightInfo,
  tournamentDivisions,
  tournamentInfo,
  whiteTee,
  YEAR,
} from './league';

export const LARGE_FLIGHT_ID = 101;
export const SMALL_FLIGHT_ID = 102;
export const PLAYOFF_FLIGHT_ID = 103;
export const SMALL_PLAYOFF_FLIGHT_ID = 104;
export const LARGE_TOURNAMENT_ID = 101;
/** A tournament that hasn't been played: sign-ups are open (#398). */
export const UPCOMING_TOURNAMENT_ID = 102;

const DAY = 86400000;
const WEEKS = 16;

// ── Golfers ─────────────────────────────────────────────────────────────────

const FIRST_NAMES = [
  'Avery',
  'Bailey',
  'Cameron',
  'Drew',
  'Ellis',
  'Frankie',
  'Hayden',
  'Jamie',
  'Kendall',
  'Logan',
  'Marlow',
  'Noel',
];
const LAST_NAMES = ['Stone', 'Whitfield', 'Ortiz', 'Lawson', 'Boone', 'Vance', 'Tate', 'Moss'];

interface Player {
  id: number;
  name: string;
  handicap: number;
}

/** The nth made-up golfer; names repeat only after 96 golfers. */
function player(n: number): Player {
  return {
    id: 1000 + n,
    // One long name, to check that columns truncate or wrap
    name:
      n === 0
        ? 'Maximiliana Featherstonehaugh-Montgomery'
        : `${FIRST_NAMES[n % FIRST_NAMES.length]} ${LAST_NAMES[(n + Math.floor(n / 24)) % LAST_NAMES.length]}`,
    handicap: 4 + ((n * 7) % 23) + (n % 10) / 10,
  };
}

const email = (p: Player) => `golfer${p.id}@example.com`;
const role = (i: number) => (i === 0 ? 'Captain' : 'Player');

/** Net strokes over par by hole, for a mix of good and bad rounds. */
const PATTERNS = [
  [0, 1, 0, -1, 1, 0, 2, 0, -1],
  [1, 1, 0, 1, 0, 2, 0, 1, 1],
  [0, 0, -1, 1, 0, 1, 0, 0, 0],
  [2, 1, 1, 0, 3, 1, 0, 2, 1],
  [1, 0, 1, 2, 0, 1, 1, 0, 0],
];

/** A deterministic 9-hole round, around the golfer's handicap. */
function round(
  roundId: number,
  p: Player,
  date: Date,
  type: string,
  extra: { match_id?: number; team_id: number; team_name: string },
): RoundData {
  const handicap = Math.round(p.handicap / 2);
  const pattern = PATTERNS[(roundId + 2 * Math.floor(roundId / 4)) % PATTERNS.length];
  const holes: HoleResultData[] = whiteTee.holes.map((hole, i) => {
    const strokes = Math.floor(handicap / 9) + (hole.stroke_index <= handicap % 9 ? 1 : 0);
    const gross = hole.par + strokes + pattern[(i + roundId) % 9];
    return {
      hole_result_id: roundId * 100 + hole.number,
      round_id: roundId,
      tee_id: whiteTee.id,
      hole_id: hole.id,
      number: hole.number,
      par: hole.par,
      yardage: hole.yardage,
      stroke_index: hole.stroke_index,
      handicap_strokes: strokes,
      gross_score: gross,
      adjusted_gross_score: gross,
      net_score: gross - strokes,
    };
  });
  const sum = (key: 'gross_score' | 'net_score') => holes.reduce((s, h) => s + h[key], 0);
  return {
    round_id: roundId,
    ...extra,
    date_played: date,
    round_type: type,
    golfer_id: p.id,
    golfer_name: p.name,
    golfer_playing_handicap: handicap,
    course_id: course.id,
    course_name: course.name,
    track_id: 1,
    track_name: 'Front',
    tee_id: whiteTee.id,
    tee_name: whiteTee.name,
    tee_gender: whiteTee.gender,
    tee_rating: whiteTee.rating,
    tee_slope: whiteTee.slope,
    tee_par: 36,
    tee_color: whiteTee.color,
    gross_score: sum('gross_score'),
    adjusted_gross_score: sum('gross_score'),
    net_score: sum('net_score'),
    holes,
  };
}

function statistics(p: Player, numRounds: number): GolferStatistics {
  const scoring = (offset: number) => ({
    avg_score: 36 + offset,
    avg_score_to_par: offset,
    avg_par_3_score: 3 + offset / 9,
    avg_par_4_score: 4 + offset / 9,
    avg_par_5_score: 5 + offset / 9,
    num_aces: 0,
    num_albatrosses: 0,
    num_eagles: p.id % 17 === 0 ? 1 : 0,
    num_birdies: p.id % 5,
    num_pars: 6 + (p.id % 12),
    num_bogeys: 10 + (p.id % 14),
    num_double_bogeys: p.id % 7,
    num_others: p.id % 3,
  });
  return {
    golfer_id: p.id,
    golfer_name: p.name,
    num_rounds: numRounds,
    num_holes: numRounds * 9,
    num_par_3_holes: numRounds * 2,
    num_par_4_holes: numRounds * 5,
    num_par_5_holes: numRounds * 2,
    gross_scoring: scoring(Math.round(p.handicap / 2) + 1),
    net_scoring: scoring(1 + (p.id % 3)),
  };
}

// ── Flights ─────────────────────────────────────────────────────────────────

interface Team {
  id: number;
  name: string;
  players: Player[];
}

/** Round robin (circle method) for one week; with an odd number of teams, one sits out. */
function pairings(teams: Team[], week: number): [Team, Team][] {
  const slots: (Team | null)[] = teams.length % 2 ? [...teams, null] : [...teams];
  const [fixed, ...rest] = slots;
  const shift = (week - 1) % rest.length;
  const order = [fixed, ...rest.slice(shift), ...rest.slice(0, shift)];
  return order
    .slice(0, order.length / 2)
    .map((home, i) => [home, order[order.length - 1 - i]])
    .filter((pair): pair is [Team, Team] => pair[0] !== null && pair[1] !== null);
}

interface LargeFlight {
  info: FlightInfo;
  divisions: DivisionData[];
  teams: FlightTeam[];
  substitutes: FlightGolfer[];
  standings: FlightStandings;
  statistics: FlightStatistics;
  summaries: MatchSummary[];
  matches: MatchData[];
  teamsData: TeamData[];
}

/** A schedule given match by match (playoffs): the home team's points, or null if unplayed. */
interface FixedSchedule {
  weeks: number;
  games: (week: number) => [Team, Team, number | null][];
}

function flight(
  id: number,
  name: string,
  playedWeeks: number,
  teams: Team[],
  extra: Partial<FlightInfo>,
  schedule?: FixedSchedule,
): LargeFlight {
  const summaries: MatchSummary[] = [];
  const matches: MatchData[] = [];
  const weeks = schedule?.weeks ?? WEEKS;
  const start = extra.start_date ?? FLIGHT_START;
  for (let week = 1; week <= weeks; week++) {
    const games: [Team, Team, number | null | undefined][] =
      schedule?.games(week) ?? pairings(teams, week).map(([h, a]) => [h, a, undefined]);
    for (const [home, away, fixed] of games) {
      const matchId = id * 1000 + summaries.length + 1;
      const played = week <= playedWeeks;
      const homeScore =
        fixed !== undefined
          ? fixed
          : played
            ? [7, 5.5, 4, 8.5, 3, 6.5, 2][(matchId + week) % 7]
            : null;
      const summary: MatchSummary = {
        match_id: matchId,
        home_team_id: home.id,
        home_team_name: home.name,
        away_team_id: away.id,
        away_team_name: away.name,
        flight_name: name,
        week,
        home_score: homeScore,
        away_score: homeScore === null ? null : 11 - homeScore,
      };
      summaries.push(summary);
      if (homeScore !== null) {
        const date = new Date(new Date(start).getTime() + (week - 1) * 7 * DAY);
        matches.push({
          ...summary,
          home_score: homeScore,
          away_score: 11 - homeScore,
          // Standings only: no hole results; the winner has more points (backend #435)
          hole_results: [],
          winner: homeScore > 5.5 ? 'Home' : homeScore < 5.5 ? 'Away' : 'Tie',
          winner_team_id: homeScore > 5.5 ? home.id : homeScore < 5.5 ? away.id : null,
          rounds: [home, away].flatMap((team, side) =>
            // Two of the team's golfers, taking turns
            [0, 1].map((i) =>
              round(
                matchId * 10 + side * 2 + i,
                team.players[(week + i) % team.players.length],
                date,
                'Flight',
                { match_id: matchId, team_id: team.id, team_name: team.name },
              ),
            ),
          ),
        });
      }
    }
  }

  const teamMatches = (team: Team) =>
    matches.filter((m) => m.home_team_id === team.id || m.away_team_id === team.id);
  const teamPoints = (team: Team, m: MatchData) =>
    m.home_team_id === team.id ? m.home_score : m.away_score;
  const flightGolfer = (p: Player, golferRole: string): FlightGolfer => ({
    golfer_id: p.id,
    name: p.name,
    role: golferRole,
    division: 'Middle',
    handicap_index: p.handicap,
    email: email(p),
  });

  return {
    info: { ...flightInfo, id, name, num_teams: teams.length, weeks, ...extra },
    divisions: flightDivisions.map((d) => ({ ...d, flight_id: id })),
    teams: teams.map((t, i) => ({
      flight_id: id,
      team_id: t.id,
      name: t.name,
      // Playoff teams are listed in seed order (backend #486)
      seed: extra.is_playoff ? i + 1 : null,
      golfers: t.players.map((p, i) => flightGolfer(p, role(i))),
    })),
    substitutes: [player(90), player(91), player(92)].map((p) => flightGolfer(p, 'Substitute')),
    standings: {
      flight_id: id,
      teams: teams
        .map((t) => {
          const played = teamMatches(t);
          const points = played.reduce((s, m) => s + teamPoints(t, m), 0);
          return {
            team_id: t.id,
            team_name: t.name,
            points_won: points,
            matches_played: played.length,
            avg_points: played.length ? Math.round((points / played.length) * 100) / 100 : 0,
          };
        })
        .sort((a, b) => b.avg_points - a.avg_points)
        .map((t, i) => ({ ...t, position: String(i + 1) })),
    },
    statistics: {
      flight_id: id,
      golfers: teams.flatMap((t) =>
        t.players.map((p, i) => {
          const played = teamMatches(t).filter((m) => m.rounds.some((r) => r.golfer_id === p.id));
          const points = played.reduce((s, m) => s + teamPoints(t, m), 0);
          return {
            ...statistics(p, played.length),
            golfer_team_id: t.id,
            golfer_team_role: role(i),
            num_matches: played.length,
            points_won: points,
            avg_points_won: played.length ? Math.round((points / played.length) * 100) / 100 : 0,
          };
        }),
      ),
    },
    summaries,
    matches,
    teamsData: teams.map((t) => ({
      id: t.id,
      flight_id: id,
      name: t.name,
      year: YEAR,
      golfers: t.players.map((p, i) => teamGolfer(t, p, i, { flight_id: id, flight_name: name })),
      matches: teamMatches(t),
    })),
  };
}

function teamGolfer(
  team: Team,
  p: Player,
  i: number,
  extra: Partial<TeamGolferData>,
): TeamGolferData {
  return {
    team_id: team.id,
    golfer_id: p.id,
    golfer_name: p.name,
    golfer_email: email(p),
    division_id: 1,
    division_name: 'Middle',
    team_name: team.name,
    year: YEAR,
    role: role(i),
    handicap_index: p.handicap,
    handicap_index_updated: 0,
    ...extra,
  };
}

/** Teams with the given roster sizes, taking golfers in order from the nth. */
function teamsOf(firstId: number, firstPlayer: number, names: string[], sizes: number[]): Team[] {
  let next = firstPlayer;
  return names.map((name, i) => ({
    id: firstId + i,
    name,
    players: Array.from({ length: sizes[i % sizes.length] }, () => player(next++)),
  }));
}

const largeFlight = flight(
  LARGE_FLIGHT_ID,
  'Tuesday Flight',
  6,
  teamsOf(
    201,
    0,
    [
      'Birdie Hunters',
      'The Incredibly Long Team Name Co',
      'Fairway Finders',
      'Pin Seekers',
      'Par Breakers',
      'The Back Nine',
      'Mulligan Men',
      'Green Machine',
      'Bogey Brigade',
      'Rough Riders',
      'Wedge Issues',
      'Slice Squad',
    ],
    [11, 2, 3, 4, 2, 5],
  ),
  { course: 'Fairway Hills Golf Club', logo_url: 'courses/FairwayHills/logo.PNG' },
);

const smallFlight = flight(
  SMALL_FLIGHT_ID,
  'Wednesday Flight',
  5,
  teamsOf(
    231,
    60,
    ['Tee Party', 'Putt Pirates', 'Links Legends', 'Bunker Buddies', 'The Shanks'],
    [2, 3],
  ),
  { course: 'Oakmont Green Golf Course', logo_url: 'courses/OakmontGreen/logo.png' },
);

// Playoffs: each week is a round, and the home team is the higher seed
const PLAYOFF_START = new Date('2026-06-08T00:00:00-04:00'); // week 2 is the clock's week
const playoffTeams = teamsOf(
  241,
  0,
  largeFlight.teams.slice(0, 8).map((t) => t.name),
  [2],
);
const smallPlayoffTeams = teamsOf(
  251,
  60,
  ['Tee Party', 'Putt Pirates', 'Links Legends', 'Bunker Buddies'],
  [2],
);

/** 8 teams: the quarterfinals played, one semifinal played, the final not yet drawn. */
const playoffFlight = flight(
  PLAYOFF_FLIGHT_ID,
  'Tuesday Flight Playoffs',
  0,
  playoffTeams,
  {
    course: 'Fairway Hills Golf Club',
    logo_url: 'courses/FairwayHills/logo.PNG',
    start_date: PLAYOFF_START,
    is_playoff: true,
  },
  {
    weeks: 3,
    games: (week) => {
      const [t1, t2, t3, t4, t5, t6, t7, t8] = playoffTeams;
      if (week === 1) {
        return [
          [t1, t8, 8],
          [t4, t5, 4.5],
          [t3, t6, 7],
          [t2, t7, 5],
        ];
      }
      return week === 2
        ? [
            [t1, t5, 6],
            [t3, t7, null],
          ]
        : [];
    },
  },
);

/** 4 teams: the semifinals played and the final drawn, not yet played. */
const smallPlayoffFlight = flight(
  SMALL_PLAYOFF_FLIGHT_ID,
  'Wednesday Flight Playoffs',
  0,
  smallPlayoffTeams,
  {
    course: 'Oakmont Green Golf Course',
    logo_url: 'courses/OakmontGreen/logo.png',
    start_date: PLAYOFF_START,
    is_playoff: true,
  },
  {
    weeks: 2,
    games: (week) => {
      const [t1, t2, t3, t4] = smallPlayoffTeams;
      return week === 1
        ? [
            [t1, t4, 6.5],
            [t2, t3, 4],
          ]
        : [[t1, t3, null]];
    },
  },
);

const largeFlights = [largeFlight, smallFlight, playoffFlight, smallPlayoffFlight];

// ── Tournament ──────────────────────────────────────────────────────────────

const tournamentTeamList = teamsOf(
  301,
  0,
  [
    'The Long Hitters',
    'Fore Horsemen',
    'Weekend Hackers',
    'Tee Party',
    'Putt Pirates',
    'Bunker Buddies',
    'Short Game Society',
    'Chip Happens',
    'Links Legends',
    'Grip It Rip It',
    'Dogleg Lefts',
    'Pin High Club',
    'The Shanks',
    'Water Hazards',
    'Lost Balls',
  ],
  [4],
);

const largeTournamentInfo: TournamentInfo = {
  ...tournamentInfo,
  id: LARGE_TOURNAMENT_ID,
  name: 'Summer Classic',
  course: 'Blue Mash Golf Course',
  logo_url: 'courses/BlueMash/logo.png',
  num_teams: tournamentTeamList.length,
};

const tournamentRounds = (team: Team): RoundData[] =>
  team.players.map((p) =>
    round(900000 + p.id, p, tournamentInfo.date!, 'Tournament', {
      team_id: team.id,
      team_name: team.name,
    }),
  );

/** Adds positions, with "T" for ties, to entries sorted by net score. */
function withPositions<T extends { net_score: number }>(
  entries: T[],
): (T & { position: string })[] {
  const sorted = [...entries].sort((a, b) => a.net_score - b.net_score);
  return sorted.map((entry) => {
    const first = sorted.findIndex((e) => e.net_score === entry.net_score) + 1;
    const tied = sorted.filter((e) => e.net_score === entry.net_score).length > 1;
    return { ...entry, position: `${tied ? 'T' : ''}${first}` };
  });
}

const largeTournamentTeams: TournamentTeam[] = tournamentTeamList.map((t) => ({
  tournament_id: LARGE_TOURNAMENT_ID,
  team_id: t.id,
  name: t.name,
  golfers: t.players.map((p, i) => ({
    golfer_id: p.id,
    name: p.name,
    role: role(i),
    division: 'Middle',
    handicap_index: p.handicap,
    email: email(p),
  })),
  rounds: tournamentRounds(t),
}));

const largeTournamentStandings: TournamentStandings = {
  tournament_id: LARGE_TOURNAMENT_ID,
  teams: withPositions(
    tournamentTeamList.map((t) => {
      // Best ball: the team's lowest score on each hole
      const rounds = tournamentRounds(t);
      const best = (key: 'gross_score' | 'net_score') =>
        whiteTee.holes.reduce((s, _, i) => s + Math.min(...rounds.map((r) => r.holes[i][key])), 0);
      return {
        team_id: t.id,
        team_name: t.name,
        gross_score: best('gross_score'),
        net_score: best('net_score'),
      };
    }),
  ),
  golfers: withPositions(
    tournamentTeamList.flatMap(tournamentRounds).map((r) => ({
      golfer_id: r.golfer_id,
      golfer_name: r.golfer_name,
      golfer_playing_handicap: r.golfer_playing_handicap ?? 0,
      gross_score: r.gross_score,
      net_score: r.net_score,
    })),
  ),
};

const largeTournamentStatistics: TournamentStatistics = {
  tournament_id: LARGE_TOURNAMENT_ID,
  golfers: tournamentTeamList.flatMap((t) =>
    t.players.map((p, i) => ({
      ...statistics(p, 1),
      golfer_team_id: t.id,
      golfer_team_role: role(i),
    })),
  ),
};

const largeTournamentTeamsData: TournamentTeamData[] = tournamentTeamList.map((t) => ({
  id: t.id,
  name: t.name,
  year: YEAR,
  tournament_id: LARGE_TOURNAMENT_ID,
  golfers: t.players.map((p, i) =>
    teamGolfer(t, p, i, {
      division_id: tournamentDivisions[0].id,
      tournament_id: LARGE_TOURNAMENT_ID,
      tournament_name: largeTournamentInfo.name,
    }),
  ),
  rounds: tournamentRounds(t),
}));

/** The team's best ball on each hole, as the server's team round gives it (#361). */
const largeTeamTrackRounds = (teamId: number): TournamentTeamRound[] => {
  const team = tournamentTeamList.find((t) => t.id === teamId);
  if (!team) {
    return [];
  }
  const rounds = tournamentRounds(team);
  const holes = whiteTee.holes.map((hole, i) => ({
    number: hole.number,
    par: hole.par,
    gross_score: Math.min(...rounds.map((r) => r.holes[i].gross_score)),
    net_score: Math.min(...rounds.map((r) => r.holes[i].net_score)),
  }));
  return [
    {
      team_id: teamId,
      track_id: rounds[0].track_id,
      par: holes.reduce((sum, h) => sum + h.par, 0),
      holes,
      gross_score: holes.reduce((sum, h) => sum + h.gross_score, 0),
      net_score: holes.reduce((sum, h) => sum + h.net_score, 0),
    },
  ];
};

// ── Upcoming tournament ─────────────────────────────────────────────────────

const upcomingTeamList = teamsOf(
  321,
  200,
  [
    'Fore Horsemen',
    'Weekend Hackers',
    'Tee Party',
    'Putt Pirates',
    'Bunker Buddies',
    'Links Legends',
    'Chip Happens',
    'The Shanks',
    'Dogleg Lefts',
  ],
  [4, 4, 4, 4, 3, 4, 4, 4, 2],
);

const upcomingTournamentInfo: TournamentInfo = {
  ...tournamentInfo,
  id: UPCOMING_TOURNAMENT_ID,
  name: 'Summer Scramble',
  date: new Date('2026-07-18T08:00:00-04:00'),
  course: 'Turf Valley Golf Course',
  address: '300 Turf Valley Road, Ellicott City, MD',
  phone: '555-0188',
  signup_start_date: new Date('2026-06-01T00:00:00-04:00'),
  signup_stop_date: new Date('2026-07-10T00:00:00-04:00'),
  members_entry_fee: 60,
  non_members_entry_fee: 75,
  bestball: 0,
  scramble: true,
  shotgun: true,
  num_teams: upcomingTeamList.length,
};

const upcomingTournamentTeams: TournamentTeam[] = upcomingTeamList.map((t) => ({
  tournament_id: UPCOMING_TOURNAMENT_ID,
  team_id: t.id,
  name: t.name,
  golfers: t.players.map((p, i) => ({
    golfer_id: p.id,
    name: p.name,
    role: role(i),
    division: 'Middle',
    handicap_index: p.handicap,
    email: email(p),
  })),
}));

const upcomingFreeAgents: TournamentFreeAgentGolfer[] = [240, 241, 242].map((n) => {
  const p = player(n);
  return {
    golfer_id: p.id,
    name: p.name,
    role: 'Free Agent',
    division: n === 241 ? 'Forward' : 'Middle',
    handicap_index: p.handicap,
    email: email(p),
  };
});

// ── Routes ──────────────────────────────────────────────────────────────────

const get = (pattern: RegExp, respond: ApiRoute['respond']): ApiRoute => ({
  method: 'GET',
  pattern,
  respond,
});

const flightById = (id: string) => largeFlights.find((f) => f.info.id === +id)!;

/** Put before league.ts's routes, whose patterns match any id. */
export const largeLeagueRoutes: ApiRoute[] = [
  get(/^flights\/info\/(10[1-4])$/, (m) => flightById(m[1]).info),
  get(/^flights\/divisions\/(10[1-4])$/, (m) => flightById(m[1]).divisions),
  get(/^flights\/teams\/(10[1-4])$/, (m) => flightById(m[1]).teams),
  get(/^flights\/substitutes\/(10[1-4])$/, (m) => flightById(m[1]).substitutes),
  get(/^flights\/standings\/(10[1-4])$/, (m) => flightById(m[1]).standings),
  get(/^flights\/statistics\/(10[1-4])$/, (m) => flightById(m[1]).statistics),
  get(/^flights\/matches\/(10[1-4])$/, (m) => flightById(m[1]).summaries),
  get(/^teams\/(2[0-5]\d)$/, (m) =>
    largeFlights.flatMap((f) => f.teamsData).find((t) => t.id === +m[1]),
  ),
  get(/^matches\/(10[1-4]\d{3})$/, (m) =>
    largeFlights.flatMap((f) => f.matches).find((x) => x.match_id === +m[1]),
  ),

  get(/^tournaments\/info\/101$/, () => largeTournamentInfo),
  get(/^tournaments\/divisions\/101$/, () =>
    tournamentDivisions.map((d) => ({ ...d, tournament_id: LARGE_TOURNAMENT_ID })),
  ),
  get(/^tournaments\/teams\/101$/, () => largeTournamentTeams),
  get(/^tournaments\/standings\/101$/, () => largeTournamentStandings),
  get(/^tournaments\/statistics\/101$/, () => largeTournamentStatistics),
  get(/^tournaments\/101\/teams\/(3\d\d)\/team-rounds$/, (m) => largeTeamTrackRounds(+m[1])),

  get(/^tournaments\/info\/102$/, () => upcomingTournamentInfo),
  get(/^tournaments\/divisions\/102$/, () =>
    tournamentDivisions.map((d) => ({ ...d, tournament_id: UPCOMING_TOURNAMENT_ID })),
  ),
  get(/^tournaments\/teams\/102$/, () => upcomingTournamentTeams),
  get(/^tournaments\/free-agents\/102$/, () => upcomingFreeAgents),
  get(/^tournaments\/standings\/102$/, () => ({
    tournament_id: UPCOMING_TOURNAMENT_ID,
    teams: [],
    golfers: [],
  })),
  get(/^tournaments\/statistics\/102$/, () => ({
    tournament_id: UPCOMING_TOURNAMENT_ID,
    golfers: [],
  })),
  get(
    /^tournaments\/team-rounds\/(3\d\d)$/,
    (m) => largeTournamentTeamsData.find((t) => t.id === +m[1])?.rounds,
  ),
];
