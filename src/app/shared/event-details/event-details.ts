import { formatDate } from '@angular/common';

import { DivisionData } from '../division.model';
import { FlightInfo } from '../flight.model';
import { TournamentInfo } from '../tournament.model';

/** One labelled fact in the details grid, e.g. "Tee times: 4:30 to 5:30 PM". */
export interface EventFact {
  label: string;
  /** May hold line breaks (an address, two fees). */
  value: string;
  /** Makes the value a link: `mailto:` or `tel:`. */
  href?: string;
}

/** What the details popover (and a phone's Info tab) shows for a flight or tournament. */
export interface EventDetails {
  /** The course name, the popover's heading. */
  title: string;
  /** The event, e.g. "Monday Flight 2026". */
  subtitle: string;
  /** Path under `assets/`. */
  logo?: string;
  facts: EventFact[];
}

/** One tee a division plays, as a row of the divisions and tees table. */
export interface DivisionTee {
  /** Unique within the table. */
  key: string;
  division: string;
  tee: string;
  track: string;
  par: number;
  rating: number;
  slope: number;
}

/** The league's dates are Eastern, as elsewhere in the app. */
export const TIMEZONE = 'ET';

const day = (date: Date, locale: string) => formatDate(date, 'MMM d', locale, TIMEZONE);

/** "100 Fairway Lane, Columbia, MD" on two lines: street, then the rest. */
function addressLines(address: string): string {
  const [street, ...rest] = address.split(',');
  return [street.trim(), rest.join(',').trim()].filter(Boolean).join('\n');
}

function secretary(label: string, name: string, email?: string): EventFact {
  return { label, value: name, href: email ? `mailto:${email.toLowerCase()}` : undefined };
}

function place(info: FlightInfo | TournamentInfo): EventFact[] {
  const facts: EventFact[] = [];
  if (info.address) {
    facts.push({ label: 'Address', value: addressLines(info.address) });
  }
  if (info.phone) {
    facts.push({ label: 'Phone', value: info.phone, href: `tel:${info.phone}` });
  }
  return facts;
}

export function flightDetails(info: FlightInfo, locale: string): EventDetails {
  const facts = place(info);
  if (info.tee_times) {
    facts.push({ label: 'Tee times', value: info.tee_times });
  }
  facts.push(
    { label: 'Season', value: `${info.weeks} weeks from ${day(info.start_date, locale)}` },
    {
      label: 'Sign-ups',
      value: `${day(info.signup_start_date, locale)} to ${day(info.signup_stop_date, locale)}`,
    },
    { label: 'Teams', value: String(info.num_teams) },
    secretary('Flight secretary', info.secretary, info.secretary_email),
  );
  return {
    title: info.course ?? info.name,
    subtitle: `${info.name} ${info.year}`,
    logo: info.logo_url,
    facts,
  };
}

export function tournamentDetails(info: TournamentInfo, locale: string): EventDetails {
  const facts = place(info);
  facts.push(
    {
      label: 'Date',
      value: info.date ? formatDate(info.date, 'EEE, MMMM d, h:mm a', locale, TIMEZONE) : 'TBD',
    },
    { label: 'Format', value: tournamentFormat(info) },
    {
      label: 'Entry fees',
      value: `$${info.members_entry_fee} members\n$${info.non_members_entry_fee} non-members`,
    },
    {
      label: 'Sign-ups',
      value: `${day(info.signup_start_date, locale)} to ${day(info.signup_stop_date, locale)}`,
    },
    { label: 'Teams', value: String(info.num_teams) },
    secretary('Tournament secretary', info.secretary, info.secretary_email),
  );
  return {
    title: info.course,
    subtitle: `${info.name} ${info.year}`,
    logo: info.logo_url,
    facts,
  };
}

/** The tournament's formats in words, e.g. "Best ball, shotgun start". */
export function tournamentFormat(info: TournamentInfo): string {
  const formats: string[] = [];
  if (info.scramble) {
    formats.push('Scramble');
  }
  if (info.shamble) {
    formats.push('Shamble');
  }
  if (info.bestball > 0) {
    formats.push(info.bestball === 1 ? 'Best ball' : `Best ball (${info.bestball})`);
  }
  if (info.ryder_cup) {
    formats.push('Ryder Cup');
  }
  if (info.chachacha) {
    formats.push('Cha-Cha-Cha');
  }
  if (info.individual) {
    formats.push('Individual');
  }
  if (info.strokeplay) {
    formats.push('Stroke play');
  }
  if (info.shotgun) {
    formats.push(formats.length > 0 ? 'shotgun start' : 'Shotgun start');
  }
  return formats.join(', ');
}

/**
 * One row per tee a division plays. Today a division has a primary and a secondary tee; more
 * would be more rows (adjaunzemis/apl-golf-league-backend#459).
 */
export function divisionTees(divisions: DivisionData[]): DivisionTee[] {
  return divisions.flatMap((division) => {
    const name = `${division.name} (${division.gender[0]})`;
    return [
      {
        key: `${division.id}-primary`,
        division: name,
        tee: division.primary_tee_name,
        track: division.primary_track_name,
        par: division.primary_tee_par,
        rating: division.primary_tee_rating,
        slope: division.primary_tee_slope,
      },
      {
        key: `${division.id}-secondary`,
        division: name,
        tee: division.secondary_tee_name,
        track: division.secondary_track_name,
        par: division.secondary_tee_par,
        rating: division.secondary_tee_rating,
        slope: division.secondary_tee_slope,
      },
    ];
  });
}
