import { TournamentStandings } from 'src/app/shared/tournament.model';
import { golferRows, hasScores, rankRows, teamRows } from './tournament-home';

describe('tournament leaderboard rows', () => {
  const standings: TournamentStandings = {
    tournament_id: 1,
    teams: [
      { team_id: 1, team_name: 'A', gross_score: 80, net_score: 70, position: '' },
      { team_id: 2, team_name: 'B', gross_score: 76, net_score: 72, position: '' },
      { team_id: 3, team_name: 'C', gross_score: 80, net_score: 69, position: '' },
    ],
    golfers: [
      {
        golfer_id: 11,
        golfer_name: 'Alex',
        golfer_playing_handicap: 4,
        gross_score: 40,
        net_score: 36,
        position: '',
      },
      {
        golfer_id: 99,
        golfer_name: 'Sub',
        golfer_playing_handicap: 9,
        gross_score: 45,
        net_score: 36,
        position: '',
      },
    ],
  };

  it('ranks by gross or net, lowest first, with T for ties', () => {
    expect(teamRows(standings, 'gross').map((r) => [r.name, r.position])).toEqual([
      ['B', '1'],
      ['A', 'T2'],
      ['C', 'T2'],
    ]);
    expect(teamRows(standings, 'net').map((r) => [r.name, r.position])).toEqual([
      ['C', '1'],
      ['A', '2'],
      ['B', '3'],
    ]);
  });

  it("gives each golfer the team they played for, when it's known", () => {
    const rows = golferRows(standings, 'net', new Map([[11, { id: 1, name: 'A' }]]));
    expect(rows.map((r) => [r.name, r.position, r.teamId, r.teamName])).toEqual([
      ['Alex', 'T1', 1, 'A'],
      ['Sub', 'T1', undefined, undefined],
    ]);
  });

  it('copies the rows instead of sorting them in place', () => {
    const rows = [
      { gross: 2, net: 1 },
      { gross: 1, net: 2 },
    ];
    rankRows(rows, 'gross');
    expect(rows[0].gross).toBe(2);
  });

  it('knows whether any score is posted', () => {
    expect(hasScores(standings)).toBe(true);
    expect(hasScores({ ...standings, teams: [] })).toBe(false);
  });
});
