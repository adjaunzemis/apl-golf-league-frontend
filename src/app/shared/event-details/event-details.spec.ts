import { DivisionData } from '../division.model';
import { FlightInfo } from '../flight.model';
import { TournamentInfo } from '../tournament.model';
import { divisionTees, flightDetails, tournamentDetails, tournamentFormat } from './event-details';

const flight: FlightInfo = {
  id: 1,
  name: 'Monday Flight',
  year: 2026,
  course: 'Fairway Hills Golf Club',
  address: '100 Fairway Lane, Columbia, MD',
  phone: '555-0100',
  logo_url: 'courses/FairwayHills/logo.png',
  secretary: 'Indigo Shaw',
  secretary_email: 'Indigo.Shaw@example.com',
  signup_start_date: new Date(2026, 2, 1, 12),
  signup_stop_date: new Date(2026, 3, 15, 12),
  start_date: new Date(2026, 4, 4, 12),
  weeks: 16,
  tee_times: '4:30 to 5:30 PM',
  num_teams: 12,
};

const tournament: TournamentInfo = {
  id: 2,
  year: 2026,
  name: 'Spring Classic',
  date: new Date(2026, 5, 6, 8),
  course: 'Blue Mash Golf Course',
  secretary: 'Jordan Ellis',
  signup_start_date: new Date(2026, 3, 1, 12),
  signup_stop_date: new Date(2026, 4, 29, 12),
  members_entry_fee: 60,
  non_members_entry_fee: 75,
  shotgun: true,
  strokeplay: false,
  bestball: 1,
  scramble: false,
  shamble: false,
  ryder_cup: false,
  individual: false,
  chachacha: false,
  num_teams: 15,
};

const fact = (facts: { label: string; value: string; href?: string }[], label: string) =>
  facts.find((f) => f.label === label);

describe('event details', () => {
  it('describes a flight with everything its old info card showed', () => {
    const details = flightDetails(flight, 'en-US');
    expect(details.title).toBe('Fairway Hills Golf Club');
    expect(details.subtitle).toBe('Monday Flight 2026');
    expect(details.facts.map((f) => f.label)).toEqual([
      'Address',
      'Phone',
      'Tee times',
      'Season',
      'Sign-ups',
      'Teams',
      'Flight secretary',
    ]);
    expect(fact(details.facts, 'Address')?.value).toBe('100 Fairway Lane\nColumbia, MD');
    expect(fact(details.facts, 'Phone')?.href).toBe('tel:555-0100');
    expect(fact(details.facts, 'Season')?.value).toBe('16 weeks from May 4');
    expect(fact(details.facts, 'Sign-ups')?.value).toBe('Mar 1 to Apr 15');
    expect(fact(details.facts, 'Flight secretary')).toEqual({
      label: 'Flight secretary',
      value: 'Indigo Shaw',
      href: 'mailto:indigo.shaw@example.com',
    });
  });

  it('leaves out what a flight doesn’t have', () => {
    const details = flightDetails(
      {
        ...flight,
        address: undefined,
        phone: undefined,
        tee_times: undefined,
        course: undefined,
        secretary_email: undefined,
      },
      'en-US',
    );
    expect(details.facts.map((f) => f.label)).not.toContain('Address');
    expect(details.facts.map((f) => f.label)).not.toContain('Phone');
    expect(details.facts.map((f) => f.label)).not.toContain('Tee times');
    expect(details.title).toBe('Monday Flight');
    expect(fact(details.facts, 'Flight secretary')?.href).toBeUndefined();
  });

  it('describes a tournament with its date, format and fees', () => {
    const details = tournamentDetails(tournament, 'en-US');
    expect(fact(details.facts, 'Date')?.value).toBe('Sat, June 6, 8:00 AM');
    expect(fact(details.facts, 'Format')?.value).toBe('Best ball, shotgun start');
    expect(fact(details.facts, 'Entry fees')?.value).toBe('$60 members\n$75 non-members');
    expect(fact(details.facts, 'Teams')?.value).toBe('15');
  });

  it('names every tournament format', () => {
    expect(tournamentFormat({ ...tournament, shotgun: false, bestball: 2 })).toBe('Best ball (2)');
    expect(tournamentFormat({ ...tournament, bestball: 0, scramble: true, shotgun: true })).toBe(
      'Scramble, shotgun start',
    );
    expect(tournamentFormat({ ...tournament, bestball: 0, shotgun: true })).toBe('Shotgun start');
  });

  it('lists each tee a division plays as its own row', () => {
    const division = {
      id: 7,
      name: 'Middle',
      gender: 'Men',
      primary_track_name: 'Front',
      primary_tee_name: 'White',
      primary_tee_par: 36,
      primary_tee_rating: 35.4,
      primary_tee_slope: 121,
      secondary_track_name: 'Back',
      secondary_tee_name: 'White',
      secondary_tee_par: 36,
      secondary_tee_rating: 35.7,
      secondary_tee_slope: 123,
    } as DivisionData;
    expect(divisionTees([division])).toEqual([
      expect.objectContaining({ division: 'Middle (M)', track: 'Front', rating: 35.4 }),
      expect.objectContaining({ division: 'Middle (M)', track: 'Back', rating: 35.7 }),
    ]);
  });
});
