/**
 * The fake API for the visual tests: each route answers a request to
 * https://api.e2e.test/<path> (see src/environments/environment.e2e.ts) with
 * fixture data from league.ts. Patterns match the path without the query
 * string. A page that calls a route missing here fails its test, listing the
 * call (see test.ts).
 */
import type { APIInfo } from '../../src/app/shared/api.model';
import { findHighlights } from './highlights';
import { largeLeagueRoutes } from './large-league';
import * as league from './league';
import type { MatchPreviewInput, TournamentInput } from '../../src/app/shared/match.model';
import type { ScorecardPreviewInput } from '../../src/app/shared/handicap.model';
import { matchPreview, scorecardPreview } from './match-preview';
import type { QualifyingRoundInput } from '../../src/app/shared/qualifying-score.model';
import { qualifyingPreview } from './qualifying';
import { teamScorecard, teamTrackRounds, tournamentPreview } from './tournament-scoring';

/** The tests' "now": week 7 of the flight, a week after the tournament. */
export const NOW = new Date('2026-06-15T10:00:00-04:00');

export interface ApiRoute {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  pattern: RegExp;
  respond: (match: RegExpExecArray, query: URLSearchParams, body: unknown) => unknown;
}

const get = (pattern: RegExp, respond: ApiRoute['respond']): ApiRoute => ({
  method: 'GET',
  pattern,
  respond,
});

const post = (pattern: RegExp, respond: ApiRoute['respond']): ApiRoute => ({
  method: 'POST',
  pattern,
  respond,
});

const apiInfo: APIInfo = {
  title: 'APL Golf League API',
  description: 'Visual test fixtures',
  version: '1.0.0',
};

export const apiRoutes: ApiRoute[] = [
  // First: the patterns below match any id
  ...largeLeagueRoutes,

  get(/^$/, () => apiInfo),
  get(/^seasons\/$/, () => league.seasons),
  get(/^officers\/$/, () => league.officers),
  get(/^highlights\/$/, (_, q) => findHighlights(q)),

  get(/^courses\/$/, () => [league.course]),
  get(/^courses\/(\d+)$/, () => league.course),

  get(/^golfers\/info$/, (_m, query) => league.golferList(query.get('year'))),
  get(/^golfers\/(\d+)\/teams$/, (m) => league.golferTeams(+m[1])),
  get(/^golfers\/(\d+)\/statistics$/, (m) => league.golferStatistics(+m[1])),
  get(/^golfers\/(\d+)$/, (m) => league.golferData(+m[1])),
  get(/^handicaps\/scoring-record-rounds\/(\d+)$/, (m) => league.scoringRecord(+m[1])),
  get(/^rounds\/$/, (_, q) => league.golferRounds(Number(q.get('golfer_id') ?? 1))),

  get(/^flights\/$/, () => league.flights),
  get(/^flights\/info\/(\d+)$/, () => league.flightInfo),
  get(/^flights\/divisions\/(\d+)$/, () => league.flightDivisions),
  get(/^flights\/teams\/(\d+)$/, () => league.flightTeams),
  get(/^flights\/substitutes\/(\d+)$/, () => league.flightSubstitutes),
  get(/^flights\/free-agents\/(\d+)$/, () => league.flightFreeAgents),
  get(/^flights\/standings\/(\d+)$/, () => league.flightStandings),
  get(/^flights\/statistics\/(\d+)$/, () => league.flightStatistics),
  get(/^flights\/matches\/(\d+)$/, () => league.matchSummaries),
  get(/^flights\/(\d+)$/, () => league.flightData),

  get(
    /^teams\/(\d+)$/,
    (m) => league.flightTeamsData.find((t) => t.id === +m[1]) ?? league.flightTeamsData[0],
  ),
  post(/^matches\/preview$/, (_, __, body) => matchPreview(body as MatchPreviewInput)),
  get(
    /^matches\/(\d+)$/,
    (m) => league.matches.find((x) => x.match_id === +m[1]) ?? league.matches[0],
  ),

  get(/^tournaments\/$/, () => league.tournaments),
  get(/^tournaments\/info\/(\d+)$/, () => league.tournamentInfo),
  get(/^tournaments\/divisions\/(\d+)$/, () => league.tournamentDivisions),
  get(/^tournaments\/teams\/(\d+)$/, () => league.tournamentTeams),
  get(/^tournaments\/free-agents\/(\d+)$/, () => league.tournamentFreeAgents),
  get(/^tournaments\/standings\/(\d+)$/, () => league.tournamentStandings),
  get(/^tournaments\/statistics\/(\d+)$/, () => league.tournamentStatistics),
  get(/^tournaments\/(\d+)\/teams\/(\d+)\/scorecard$/, (m) => teamScorecard(+m[1], +m[2])),
  get(/^tournaments\/(\d+)\/teams\/(\d+)\/team-rounds$/, (m) => teamTrackRounds(+m[1], +m[2])),
  post(/^tournaments\/(\d+)\/rounds\/preview$/, (m, _, body) =>
    tournamentPreview(+m[1], body as TournamentInput),
  ),
  get(
    /^tournaments\/team-rounds\/(\d+)$/,
    (m) => league.tournamentTeamsData.find((t) => t.id === +m[1])?.rounds ?? [],
  ),
  get(/^tournaments\/(\d+)$/, (m) =>
    +m[1] === 2 ? league.scrambleTournamentData : league.tournamentData,
  ),

  post(/^handicaps\/scorecard-preview$/, (_, __, body) =>
    scorecardPreview(body as ScorecardPreviewInput),
  ),
  post(/^handicaps\/qualifying-score\/preview$/, (_, __, body) =>
    qualifyingPreview(body as QualifyingRoundInput),
  ),

  get(/^payments\/dues\/amounts$/, () => league.leagueDues),
  get(/^payments\/dues\/(info|data)$/, () => league.duesPayments),
  get(/^payments\/fees\/(info|data)\/(\d+)$/, () => league.entryFeePayments),
];
