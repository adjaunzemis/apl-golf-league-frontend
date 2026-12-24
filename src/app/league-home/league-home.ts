import { formatDate } from '@angular/common';

import { FlightInfo } from '../shared/flight.model';
import { TournamentInfo } from '../shared/tournament.model';
import { isSignupOpen } from '../shared/signup-window';

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

/** Whole days from `from` to `to`, by calendar date. */
function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / DAY);
}

/** Where a flight's season is on `today`: "Week 7 of 16", "Starts May 4" or "Finished". */
export function flightSchedule(
  flight: Pick<FlightInfo, 'start_date' | 'weeks'>,
  today: Date,
  locale: string,
): string {
  if (!flight.start_date || !flight.weeks) {
    return '';
  }
  const days = daysBetween(flight.start_date, today);
  if (days < 0) {
    return `Starts ${formatDate(flight.start_date, 'MMM d', locale)}`;
  }
  const week = Math.floor(days / 7) + 1;
  return week > flight.weeks ? 'Finished' : `Week ${week} of ${flight.weeks}`;
}

export type TournamentStatus = 'final' | 'today' | 'signups-open' | 'upcoming' | 'unscheduled';

/** Where a tournament stands on `today`: played, today, open for sign-ups or still to come. */
export function tournamentStatus(
  tournament: Pick<TournamentInfo, 'date' | 'signup_start_date' | 'signup_stop_date'>,
  today: Date,
): TournamentStatus {
  if (!tournament.date) {
    return isSignupOpen(tournament, today) ? 'signups-open' : 'unscheduled';
  }
  const days = daysBetween(today, tournament.date);
  if (days < 0) {
    return 'final';
  }
  if (days === 0) {
    return 'today';
  }
  return isSignupOpen(tournament, today) ? 'signups-open' : 'upcoming';
}

export const TOURNAMENT_STATUS: Record<
  TournamentStatus,
  { label: string; severity: 'success' | 'info' | 'warn' | 'secondary' }
> = {
  final: { label: 'Final', severity: 'success' },
  today: { label: 'Today', severity: 'warn' },
  'signups-open': { label: 'Sign-ups open', severity: 'info' },
  upcoming: { label: 'Upcoming', severity: 'secondary' },
  unscheduled: { label: 'Date TBD', severity: 'secondary' },
};

/** The season's tournaments by date, those without one last. Returns a copy. */
export function byDate<T extends Pick<TournamentInfo, 'date'>>(tournaments: readonly T[]): T[] {
  const time = (t: T) => (t.date ? t.date.getTime() : Infinity);
  return [...tournaments].sort((a, b) => time(a) - time(b));
}

/** The first tournament that hasn't been played yet on `today`, if any. */
export function nextTournament<
  T extends Pick<TournamentInfo, 'date' | 'signup_start_date' | 'signup_stop_date'>,
>(tournaments: readonly T[], today: Date): T | undefined {
  return byDate(tournaments).find((t) => tournamentStatus(t, today) !== 'final');
}
