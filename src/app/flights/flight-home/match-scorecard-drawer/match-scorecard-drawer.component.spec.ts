import { TestBed } from '@angular/core/testing';

import { MatchScorecardDrawerComponent } from './match-scorecard-drawer.component';
import { MatchesService } from 'src/app/matches/matches.service';
import { MatchData } from 'src/app/shared/match.model';
import { fakeRequestState } from 'src/app/testing/component-testing';

describe('MatchScorecardDrawerComponent', () => {
  function setup() {
    const state = fakeRequestState<MatchData>();
    const getMatch = vi.fn(() => state.start());
    TestBed.configureTestingModule({
      providers: [{ provide: MatchesService, useValue: { match: state.state, getMatch } }],
    });
    const fixture = TestBed.createComponent(MatchScorecardDrawerComponent);
    fixture.detectChanges();
    return { fixture, state, getMatch };
  }

  it('loads the match it is given, once', () => {
    const { fixture, getMatch } = setup();
    expect(getMatch).not.toHaveBeenCalled();

    fixture.componentRef.setInput('matchId', 7);
    fixture.detectChanges();
    expect(getMatch).toHaveBeenCalledWith(7);
    expect(getMatch).toHaveBeenCalledTimes(1);
  });

  it("ignores another match's details, such as one from another page", () => {
    const { fixture, state } = setup();
    fixture.componentRef.setInput('matchId', 7);
    fixture.detectChanges();
    state.respond({ match_id: 3, week: 2, rounds: [] } as unknown as MatchData);
    fixture.detectChanges();
    expect(fixture.componentInstance.match()).toBeUndefined();
    expect(fixture.componentInstance.title()).toBe('Scorecard');

    state.respond({ match_id: 7, week: 6, rounds: [] } as unknown as MatchData);
    fixture.detectChanges();
    expect(fixture.componentInstance.title()).toBe('Week 6 scorecard');
  });
});
