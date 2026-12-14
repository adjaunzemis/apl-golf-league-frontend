import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MatchScorecardScoreLineComponent } from './match-scorecard-score-line.component';
import { MatchData, MatchHoleResult, MatchWinner } from 'src/app/shared/match.model';

describe('MatchScorecardScoreLineComponent', () => {
  let fixture: ComponentFixture<MatchScorecardScoreLineComponent>;

  const hole = (winner: MatchWinner) => ({ winner }) as MatchHoleResult;
  const match = (winners: MatchWinner[], winnerTeamId: number | null) =>
    ({
      home_team_id: 1,
      away_team_id: 2,
      hole_results: winners.map(hole),
      winner_team_id: winnerTeamId,
    }) as MatchData;

  const render = (data: MatchData, topTeamId = 1, bottomTeamId = 2) => {
    fixture.componentRef.setInput('match', data);
    fixture.componentRef.setInput('topTeamId', topTeamId);
    fixture.componentRef.setInput('bottomTeamId', bottomTeamId);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const arrows = (cell: Element) =>
      [...cell.querySelectorAll('div:not(.total-score)')].map((d) => d.className);
    return {
      holes: [...el.querySelectorAll('td.hole')].map((cell) => arrows(cell)[0]),
      total: arrows(el.querySelector('td.total')!),
    };
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(MatchScorecardScoreLineComponent);
  });

  it("shows the API's hole winners, with the home team on top", () => {
    const { holes } = render(match(['Home', 'Away', 'Tie'], 1));
    expect(holes).toEqual(['arrow-up', 'arrow-down', 'dash']);
  });

  it('points the arrows the other way with the away team on top', () => {
    const { holes, total } = render(match(['Home', 'Away', 'Tie'], 1), 2, 1);
    expect(holes).toEqual(['arrow-down', 'arrow-up', 'dash']);
    expect(total).toEqual(['arrow-down', 'arrow-down']);
  });

  it('shows the match winner: the team with more points', () => {
    expect(render(match(['Away'], 1)).total).toEqual(['arrow-up', 'arrow-up']);
    expect(render(match(['Home'], 2)).total).toEqual(['arrow-down', 'arrow-down']);
  });

  it('shows both arrows for a tied or unscored match', () => {
    expect(render(match(['Tie'], null)).total).toEqual(['arrow-up', 'arrow-down']);
    expect(render(match([], null)).holes).toEqual([]);
  });
});
