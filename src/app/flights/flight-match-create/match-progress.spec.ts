import {
  formatPoints,
  isPosted,
  netLeadText,
  strokeHoles,
  thruLabel,
  winnerMark,
} from './match-progress';
import { MatchHoleResult, MatchProgress, MatchSummary } from 'src/app/shared/match.model';

describe('match progress', () => {
  const progress = (home: number, away: number, holes = [1, 2, 3]): MatchProgress => ({
    holes_complete: holes,
    home_hole_points: 2,
    away_hole_points: 1,
    home_net_total: home,
    away_net_total: away,
  });

  it('formats points', () => {
    expect(formatPoints(3)).toBe('3');
    expect(formatPoints(5.5)).toBe('5.5');
  });

  it('says how far the match is', () => {
    expect(thruLabel([], 1)).toBe('No holes yet');
    expect(thruLabel([3, 1, 2], 1)).toBe('Thru 3');
    expect(thruLabel([10, 11], 10)).toBe('Thru 2');
    expect(thruLabel([1, 3], 1)).toBe('2 holes in');
  });

  it('says who leads the net total, lowest first', () => {
    expect(netLeadText(progress(30, 31), 'Birdies', 'Eagles')).toBe(
      'Birdies lead net total by 1, worth 2 points if it holds',
    );
    expect(netLeadText(progress(33, 31), 'Birdies', 'Eagles')).toContain('Eagles lead');
    expect(netLeadText(progress(31, 31), 'Birdies', 'Eagles')).toContain('tied');
    expect(netLeadText(progress(0, 0, []), 'Birdies', 'Eagles')).toBe('');
  });

  it('marks hole winners and lists stroke holes', () => {
    const result = (winner: MatchHoleResult['winner'], away = 0) =>
      ({
        winner,
        home_team_handicap_strokes: 0,
        away_team_handicap_strokes: away,
      }) as MatchHoleResult;
    expect([result('Home'), result('Away'), result('Tie')].map(winnerMark)).toEqual([
      '▲',
      '▼',
      '–',
    ]);
    expect(winnerMark(undefined)).toBe('');
    expect(
      strokeHoles([result('Tie', 1), result('Tie'), result('Tie', 2)], [1, 2, 3], false),
    ).toEqual({
      total: 3,
      holes: [1, 3],
    });
  });

  it('knows a posted match by its points', () => {
    expect(isPosted({ home_score: 8, away_score: 3 } as MatchSummary)).toBe(true);
    expect(isPosted({ home_score: null, away_score: null } as MatchSummary)).toBe(false);
  });
});
