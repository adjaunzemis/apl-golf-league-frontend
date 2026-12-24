import { formatDate } from '@angular/common';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';

const DAY = 24 * 60 * 60 * 1000;

/** The week `today` falls in, from 1 to the last week: before the season, week 1; after, the last. */
export function currentWeek(info: Pick<FlightInfo, 'start_date' | 'weeks'>, today: Date): number {
  const start = new Date(info.start_date);
  start.setHours(0, 0, 0, 0);
  const day = new Date(today);
  day.setHours(0, 0, 0, 0);
  const week = Math.floor(Math.round((day.getTime() - start.getTime()) / DAY) / 7) + 1;
  return Math.min(Math.max(week, 1), Math.max(info.weeks, 1));
}

/** A week's first day. */
export function weekStart(info: Pick<FlightInfo, 'start_date'>, week: number): Date {
  const start = new Date(info.start_date);
  start.setDate(start.getDate() + (week - 1) * 7);
  return start;
}

/** A week's days, e.g. "Jun 15 to 21", or "Jun 29 to Jul 5" across a month. */
export function weekRange(
  info: Pick<FlightInfo, 'start_date'>,
  week: number,
  locale: string,
): string {
  const first = weekStart(info, week);
  const last = new Date(first);
  last.setDate(last.getDate() + 6);
  const end =
    first.getMonth() === last.getMonth()
      ? formatDate(last, 'd', locale)
      : formatDate(last, 'MMM d', locale);
  return `${formatDate(first, 'MMM d', locale)} to ${end}`;
}

export interface FlightTeamName {
  id: number;
  name: string;
}

/** Every team in the schedule, by name. */
export function scheduleTeams(matches: readonly MatchSummary[]): FlightTeamName[] {
  const teams = new Map<number, string>();
  for (const match of matches) {
    teams.set(match.home_team_id, match.home_team_name);
    teams.set(match.away_team_id, match.away_team_name);
  }
  return [...teams]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether a match has a result. */
export function isPlayed(match: MatchSummary): boolean {
  return match.home_score !== null && match.away_score !== null;
}

/** One week: its matches, and the teams that sit it out (with an odd number of teams). */
export interface MatchWeek {
  matches: MatchSummary[];
  byes: FlightTeamName[];
}

export function matchWeek(
  matches: readonly MatchSummary[],
  teams: readonly FlightTeamName[],
  week: number,
): MatchWeek {
  const thisWeek = matches.filter((match) => match.week === week);
  const playing = new Set(thisWeek.flatMap((match) => [match.home_team_id, match.away_team_id]));
  return {
    matches: thisWeek,
    byes: thisWeek.length > 0 ? teams.filter((team) => !playing.has(team.id)) : [],
  };
}

/** A week of one team's season, from its side: the opponent and the score, or a bye. */
export interface TeamWeek {
  week: number;
  match?: MatchSummary;
  opponent?: string;
  home?: boolean;
  /** The team's points, then the opponent's; null until played. */
  score: [number, number] | null;
}

export function teamSeason(
  matches: readonly MatchSummary[],
  teamId: number,
  weeks: number,
): TeamWeek[] {
  return Array.from({ length: weeks }, (_, i): TeamWeek => {
    const week = i + 1;
    const match = matches.find(
      (m) => m.week === week && (m.home_team_id === teamId || m.away_team_id === teamId),
    );
    if (!match) {
      return { week, score: null };
    }
    const home = match.home_team_id === teamId;
    return {
      week,
      match,
      home,
      opponent: home ? match.away_team_name : match.home_team_name,
      score: isPlayed(match)
        ? home
          ? [match.home_score!, match.away_score!]
          : [match.away_score!, match.home_score!]
        : null,
    };
  });
}

/** A score like "8 – 3". */
export function scoreText(home: number | null, away: number | null): string {
  return `${home ?? ''} – ${away ?? ''}`;
}

/** Which side won a played match; null for a tie or an unplayed match. */
export function winner(match: MatchSummary): 'home' | 'away' | null {
  if (
    match.home_score === null ||
    match.away_score === null ||
    match.home_score === match.away_score
  ) {
    return null;
  }
  return match.home_score > match.away_score ? 'home' : 'away';
}

/** Each team's number in the schedule, by first appearance (the numbers the grid's cells show). */
export function scheduleNumbers(matches: readonly MatchSummary[]): Map<number, number> {
  const numbers = new Map<number, number>();
  for (const match of [...matches].sort((a, b) => a.week - b.week || a.match_id - b.match_id)) {
    for (const id of [match.home_team_id, match.away_team_id]) {
      if (!numbers.has(id)) {
        numbers.set(id, numbers.size + 1);
      }
    }
  }
  return numbers;
}
