import { TournamentStandings } from 'src/app/shared/tournament.model';

export type ScoreKind = 'gross' | 'net';

/** A leaderboard row: a team, or a golfer with the team they played for. */
export interface LeaderboardRow {
  id: number;
  name: string;
  /** The team whose scorecard the row opens. */
  teamId?: number;
  teamName?: string;
  handicap?: number;
  gross: number;
  net: number;
  /** "1", or "T3" for a tie, by the score picked. */
  position: string;
}

/**
 * Rows ranked by gross or net, lowest first, with "T" before a tied position. The API leaves
 * `position` empty (its standings don't rank yet), so the page ranks what it shows.
 */
export function rankRows<T extends { gross: number; net: number }>(
  rows: readonly T[],
  kind: ScoreKind,
): (T & { position: string })[] {
  const sorted = [...rows].sort((a, b) => a[kind] - b[kind]);
  return sorted.map((row) => {
    const first = sorted.findIndex((other) => other[kind] === row[kind]);
    const tied = sorted.filter((other) => other[kind] === row[kind]).length > 1;
    return { ...row, position: `${tied ? 'T' : ''}${first + 1}` };
  });
}

/** The teams' rows, ranked. */
export function teamRows(standings: TournamentStandings, kind: ScoreKind): LeaderboardRow[] {
  return rankRows(
    standings.teams.map((team) => ({
      id: team.team_id,
      name: team.team_name,
      teamId: team.team_id,
      gross: team.gross_score,
      net: team.net_score,
    })),
    kind,
  );
}

/** The golfers' rows, ranked, each with the team they played for (when known). */
export function golferRows(
  standings: TournamentStandings,
  kind: ScoreKind,
  teamOf: ReadonlyMap<number, { id: number; name: string }>,
): LeaderboardRow[] {
  return rankRows(
    standings.golfers.map((golfer) => {
      const team = teamOf.get(golfer.golfer_id);
      return {
        id: golfer.golfer_id,
        name: golfer.golfer_name,
        teamId: team?.id,
        teamName: team?.name,
        handicap: golfer.golfer_playing_handicap,
        gross: golfer.gross_score,
        net: golfer.net_score,
      };
    }),
    kind,
  );
}

/** Whether any team has posted a score yet. */
export function hasScores(standings: TournamentStandings): boolean {
  return standings.teams.some((team) => team.gross_score > 0);
}
