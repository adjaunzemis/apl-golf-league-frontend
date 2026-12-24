import { flightSchedule, nextTournament, tournamentStatus } from './league-home';
import { isSignupOpen } from '../shared/signup-window';

const day = (month: number, date: number, hour = 12) => new Date(2026, month - 1, date, hour);

describe('flightSchedule', () => {
  const flight = { start_date: day(5, 4, 0), weeks: 16 };

  it('counts weeks from the start date', () => {
    expect(flightSchedule(flight, day(5, 4), 'en-US')).toBe('Week 1 of 16');
    expect(flightSchedule(flight, day(5, 10), 'en-US')).toBe('Week 1 of 16');
    expect(flightSchedule(flight, day(5, 11), 'en-US')).toBe('Week 2 of 16');
    expect(flightSchedule(flight, day(6, 15), 'en-US')).toBe('Week 7 of 16');
    expect(flightSchedule(flight, day(8, 23), 'en-US')).toBe('Week 16 of 16');
  });

  it('says when a flight starts, and when it has finished', () => {
    expect(flightSchedule(flight, day(5, 3), 'en-US')).toBe('Starts May 4');
    expect(flightSchedule(flight, day(8, 24), 'en-US')).toBe('Finished');
  });
});

describe('tournamentStatus', () => {
  const tournament = {
    date: day(7, 18, 8),
    signup_start_date: day(6, 1, 0),
    signup_stop_date: day(7, 10, 0),
  };

  it('follows the sign-up window and the date', () => {
    expect(tournamentStatus(tournament, day(5, 1))).toBe('upcoming');
    expect(tournamentStatus(tournament, day(6, 15))).toBe('signups-open');
    expect(tournamentStatus(tournament, day(7, 12))).toBe('upcoming');
    expect(tournamentStatus(tournament, day(7, 18, 15))).toBe('today');
    expect(tournamentStatus(tournament, day(7, 19))).toBe('final');
  });

  it('handles a tournament with no date yet', () => {
    expect(tournamentStatus({ ...tournament, date: undefined! }, day(5, 1))).toBe('unscheduled');
    expect(tournamentStatus({ ...tournament, date: undefined! }, day(6, 15))).toBe('signups-open');
  });
});

describe('nextTournament', () => {
  const window = { signup_start_date: day(1, 1), signup_stop_date: day(1, 2) };

  it('is the earliest one not played yet, whatever the list order', () => {
    const july = { ...window, date: day(7, 18) };
    const june = { ...window, date: day(6, 6) };
    const august = { ...window, date: day(8, 22) };
    expect(nextTournament([august, july, june], day(6, 15))).toBe(july);
    expect(nextTournament([august, july, june], day(6, 6))).toBe(june);
    expect(nextTournament([july, june], day(9, 1))).toBeUndefined();
  });
});

describe('isSignupOpen', () => {
  it('includes the start and stop moments', () => {
    const event = { signup_start_date: day(6, 1, 0), signup_stop_date: day(7, 10, 0) };
    expect(isSignupOpen(event, day(6, 1, 0))).toBe(true);
    expect(isSignupOpen(event, day(7, 10, 0))).toBe(true);
    expect(isSignupOpen(event, day(5, 31))).toBe(false);
    expect(isSignupOpen(event, day(7, 10, 1))).toBe(false);
  });
});
