import { TestBed } from '@angular/core/testing';

import { MatchScorecardComponent } from './match-scorecard.component';
import { MatchData } from 'src/app/shared/match.model';

const match = { home_team_id: 1, away_team_id: 2, rounds: [] } as unknown as MatchData;

describe('MatchScorecardComponent', () => {
  const create = (topTeamId: number) => {
    const fixture = TestBed.createComponent(MatchScorecardComponent);
    fixture.componentRef.setInput('match', match);
    fixture.componentRef.setInput('topTeamId', topTeamId);
    return fixture;
  };

  it('puts the chosen team on top and the other underneath', () => {
    const component = create(2).componentInstance;
    expect(component.topTeam()).toBe(2);
    expect(component.bottomTeam()).toBe(1);
  });

  it('puts the home team on top when no team is chosen', () => {
    const component = create(0).componentInstance;
    expect(component.topTeam()).toBe(1);
    expect(component.bottomTeam()).toBe(2);
  });

  it('follows a change of top team', () => {
    const fixture = create(1);
    fixture.componentRef.setInput('topTeamId', 2);
    expect(fixture.componentInstance.topTeam()).toBe(2);
    expect(fixture.componentInstance.bottomTeam()).toBe(1);
  });
});
