import { flightEvent, signupParams, signupRequest, signupStatus, tournamentEvent } from './signups';
import { FlightInfo } from '../shared/flight.model';
import { TournamentInfo } from '../shared/tournament.model';

const day = (month: number, date: number) => new Date(2026, month - 1, date, 12);

describe('sign-up helpers', () => {
  const window = { signup_start_date: day(4, 1), signup_stop_date: day(4, 15) };

  it('says whether sign-ups are open, soon or closed', () => {
    expect(signupStatus(window, day(3, 31))).toBe('soon');
    expect(signupStatus(window, day(4, 1))).toBe('open');
    expect(signupStatus(window, day(4, 15))).toBe('open');
    expect(signupStatus(window, day(4, 16))).toBe('closed');
  });

  it('describes a flight and its sign-up window', () => {
    const flight = {
      ...window,
      id: 1,
      name: 'Monday Flight',
      course: 'Fairway Hills',
      tee_times: '4:30 to 5:30 PM',
    } as FlightInfo;
    expect(flightEvent(flight, day(4, 2), 'en-US')).toMatchObject({
      kind: 'flight',
      summary: 'Fairway Hills, 4:30 to 5:30 PM',
      status: 'open',
      window: 'Sign up by Apr 15',
    });
    expect(flightEvent(flight, day(3, 2), 'en-US').window).toBe('Sign-ups start Apr 1');
    expect(flightEvent(flight, day(5, 2), 'en-US').window).toBe('Closed Apr 15');
  });

  it('describes a tournament, with or without a date', () => {
    const tournament = {
      ...window,
      id: 2,
      name: 'Summer Scramble',
      course: 'Turf Valley',
      date: day(7, 18),
    } as TournamentInfo;
    expect(tournamentEvent(tournament, day(4, 2), 'en-US').summary).toBe(
      'Sat, July 18, Turf Valley',
    );
    expect(tournamentEvent({ ...tournament, date: undefined! }, day(4, 2), 'en-US').summary).toBe(
      'Date TBD, Turf Valley',
    );
  });

  it('reads the event or list the URL asks for', () => {
    expect(signupRequest({ flight: '3' })).toEqual({ kind: 'flight', id: 3 });
    expect(signupRequest({ tournament: '2' })).toEqual({ kind: 'tournament', id: 2 });
    expect(signupRequest({ flight: 'abc' })).toEqual({ kind: 'flight', id: undefined });
    expect(signupRequest({ type: 'flights' })).toEqual({ kind: 'flight' });
    expect(signupRequest({ type: 'tournaments' })).toEqual({ kind: 'tournament' });
    expect(signupRequest({})).toEqual({ kind: 'tournament' });
  });

  it('writes the URL for an event or a list', () => {
    expect(signupParams('flight', 3)).toEqual({ flight: 3 });
    expect(signupParams('tournament')).toEqual({ type: 'tournaments' });
  });
});
