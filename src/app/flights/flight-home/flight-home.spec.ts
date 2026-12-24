import { MatchSummary } from 'src/app/shared/match.model';
import {
  currentWeek,
  matchWeek,
  scheduleNumbers,
  scheduleTeams,
  teamSeason,
  weekRange,
  winner,
} from './flight-home';

const info = { start_date: new Date(2026, 4, 4), weeks: 16 }; // Monday, May 4

function match(
  id: number,
  week: number,
  home: number,
  away: number,
  score: [number, number] | null = null,
): MatchSummary {
  return {
    match_id: id,
    week,
    home_team_id: home,
    home_team_name: `Team ${home}`,
    away_team_id: away,
    away_team_name: `Team ${away}`,
    flight_name: 'Monday',
    home_score: score?.[0] ?? null,
    away_score: score?.[1] ?? null,
  };
}

describe('flight page helpers', () => {
  it('finds the current week, and stays in the season before and after it', () => {
    expect(currentWeek(info, new Date(2026, 5, 15))).toBe(7);
    expect(currentWeek(info, new Date(2026, 5, 21, 23))).toBe(7);
    expect(currentWeek(info, new Date(2026, 0, 1))).toBe(1);
    expect(currentWeek(info, new Date(2027, 0, 1))).toBe(16);
  });

  it('names a week by its days, across a month end too', () => {
    expect(weekRange(info, 7, 'en-US')).toBe('Jun 15 to 21');
    expect(weekRange(info, 9, 'en-US')).toBe('Jun 29 to Jul 5');
  });

  it('lists who has a bye in a week with an odd number of teams', () => {
    const matches = [match(1, 1, 1, 2), match(2, 2, 2, 3)];
    const teams = scheduleTeams(matches);
    expect(matchWeek(matches, teams, 1).byes.map((t) => t.name)).toEqual(['Team 3']);
    // A week with no matches at all isn't three byes
    expect(matchWeek(matches, teams, 5)).toEqual({ matches: [], byes: [] });
  });

  it("gives a team's season from its side, with byes", () => {
    const matches = [match(1, 1, 1, 2, [8, 3]), match(2, 3, 3, 1)];
    expect(teamSeason(matches, 2, 3)).toEqual([
      { week: 1, match: matches[0], home: false, opponent: 'Team 1', score: [3, 8] },
      { week: 2, score: null },
      { week: 3, score: null },
    ]);
    expect(teamSeason(matches, 1, 3)[2]).toMatchObject({ opponent: 'Team 3', home: false });
  });

  it('numbers teams by their first match in the schedule', () => {
    const numbers = scheduleNumbers([match(2, 2, 3, 1), match(1, 1, 2, 4)]);
    expect([...numbers]).toEqual([
      [2, 1],
      [4, 2],
      [3, 3],
      [1, 4],
    ]);
  });

  it('knows the winner, a tie and an unplayed match', () => {
    expect(winner(match(1, 1, 1, 2, [7, 4]))).toBe('home');
    expect(winner(match(1, 1, 1, 2, [2, 9]))).toBe('away');
    expect(winner(match(1, 1, 1, 2, [5.5, 5.5]))).toBeNull();
    expect(winner(match(1, 1, 1, 2))).toBeNull();
  });
});
