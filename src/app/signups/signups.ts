import { formatDate } from '@angular/common';
import { Params } from '@angular/router';

import { FlightInfo } from '../shared/flight.model';
import { TournamentInfo } from '../shared/tournament.model';
import { isSignupOpen } from '../shared/signup-window';

/** What a golfer signs up for. */
export type SignupKind = 'flight' | 'tournament';

/** The flight or tournament a sign-up form posts to. */
export interface SignupTarget {
  kind: SignupKind;
  id: number;
}

/** A division a golfer can sign up in: only its id and name are needed. */
export interface SignupDivision {
  id: number;
  name: string;
}

/** A golfer on a team, or signed up as a free agent or substitute. */
export interface SignupGolfer {
  golfer_id: number;
  name: string;
  role: string;
  division: string;
  email?: string;
}

/** A team as the sign-up page lists it, for a flight or a tournament. */
export interface SignupTeam {
  team_id: number;
  name: string;
  golfers: SignupGolfer[];
}

/** How a golfer joins: a team, a free agent or (flights only) a substitute. */
export type JoinMode = 'team' | 'free-agent' | 'substitute';

export type SignupStatus = 'open' | 'soon' | 'closed';

export const SIGNUP_STATUS: Record<
  SignupStatus,
  { label: string; severity: 'success' | 'info' | 'secondary' }
> = {
  open: { label: 'Open', severity: 'success' },
  soon: { label: 'Soon', severity: 'info' },
  closed: { label: 'Closed', severity: 'secondary' },
};

/** One row of the event list: a flight or a tournament, with what the list shows. */
export interface SignupEvent {
  kind: SignupKind;
  id: number;
  name: string;
  logo?: string;
  /** e.g. "Fairway Hills, 4:30 to 5:30 PM" or "Sat, July 18, Turf Valley". */
  summary: string;
  status: SignupStatus;
  /** e.g. "Sign up by Apr 15", "Sign-ups start Jul 20" or "Closed May 29". */
  window: string;
  info: FlightInfo | TournamentInfo;
}

/** The league's dates are Eastern, as elsewhere in the app. */
const TIMEZONE = 'ET';

export function signupStatus(
  event: { signup_start_date: Date; signup_stop_date: Date },
  now: Date,
): SignupStatus {
  if (isSignupOpen(event, now)) {
    return 'open';
  }
  return now < event.signup_start_date ? 'soon' : 'closed';
}

function signupWindow(
  event: { signup_start_date: Date; signup_stop_date: Date },
  status: SignupStatus,
  locale: string,
): string {
  const day = (date: Date) => formatDate(date, 'MMM d', locale, TIMEZONE);
  switch (status) {
    case 'open':
      return `Sign up by ${day(event.signup_stop_date)}`;
    case 'soon':
      return `Sign-ups start ${day(event.signup_start_date)}`;
    case 'closed':
      return `Closed ${day(event.signup_stop_date)}`;
  }
}

export function flightEvent(info: FlightInfo, now: Date, locale: string): SignupEvent {
  const status = signupStatus(info, now);
  return {
    kind: 'flight',
    id: info.id,
    name: info.name,
    logo: info.logo_url,
    summary: [info.course, info.tee_times].filter(Boolean).join(', '),
    status,
    window: signupWindow(info, status, locale),
    info,
  };
}

export function tournamentEvent(info: TournamentInfo, now: Date, locale: string): SignupEvent {
  const status = signupStatus(info, now);
  const date = info.date ? formatDate(info.date, 'EEE, MMMM d', locale, TIMEZONE) : 'Date TBD';
  return {
    kind: 'tournament',
    id: info.id,
    name: info.name,
    logo: info.logo_url,
    summary: [date, info.course].filter(Boolean).join(', '),
    status,
    window: signupWindow(info, status, locale),
    info,
  };
}

/**
 * What the sign-up page's URL asks for: `?flight=<id>` or `?tournament=<id>` for one event,
 * otherwise `?type=flights` or `?type=tournaments` for a list (tournaments by default).
 */
export function signupRequest(params: Params): { kind: SignupKind; id?: number } {
  for (const kind of ['flight', 'tournament'] as const) {
    if (params[kind] !== undefined) {
      const id = Number(params[kind]);
      return { kind, id: Number.isInteger(id) && id > 0 ? id : undefined };
    }
  }
  return { kind: params['type'] === 'flights' ? 'flight' : 'tournament' };
}

/** The URL's query parameters for an event, or for a list of events of one kind. */
export function signupParams(kind: SignupKind, id?: number): Params {
  return id === undefined ? { type: `${kind}s` } : { [kind]: id };
}
