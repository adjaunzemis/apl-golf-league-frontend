import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FlightScheduleWeeklyComponent } from './flight-schedule-weekly.component';
import { MatchesService } from 'src/app/matches/matches.service';
import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchData, MatchSummary } from 'src/app/shared/match.model';
import {
  FakeRequestState,
  fakeRequestState,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/** Picking a match in the weekly schedule loads its scorecard below the carousel. */
describe('FlightScheduleWeeklyComponent', () => {
  let fixture: ComponentFixture<FlightScheduleWeeklyComponent>;
  let component: FlightScheduleWeeklyComponent;
  let el: HTMLElement;
  let match: FakeRequestState<MatchData>;
  let getMatch: ReturnType<typeof vi.fn>;

  const summary = {
    match_id: 5,
    week: 1,
    home_team_name: 'Birdies',
    away_team_name: 'Bogeys',
    home_score: null,
    away_score: null,
  } as unknown as MatchSummary;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    match = fakeRequestState({ loading: false });
    getMatch = vi.fn(() => match.start());
    TestBed.configureTestingModule({
      imports: [FlightScheduleWeeklyComponent],
      providers: [{ provide: MatchesService, useValue: { match: match.state, getMatch } }],
    });
    fixture = TestBed.createComponent(FlightScheduleWeeklyComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('info', {
      weeks: 2,
      start_date: new Date(2027, 4, 3),
    } as FlightInfo);
    fixture.componentRef.setInput('matches', [summary]);
    fixture.componentRef.setInput('currentWeek', 1);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const pick = () => {
    component.selectedMatch = summary;
    component.onMatchSelected();
    fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
  };
  const busy = () => el.querySelector('[aria-busy="true"][aria-label="Loading scorecard"]');

  it('loads the picked match and shows a skeleton until it arrives', () => {
    pick();
    expect(getMatch).toHaveBeenCalledWith(5);
    expect(busy()).not.toBeNull();

    match.respond({ match_id: 5, rounds: [] } as unknown as MatchData);
    fixture.detectChanges();
    expect(busy()).toBeNull();
  });

  it("ignores details for a match that isn't the one picked", () => {
    pick();
    match.respond({ match_id: 99, rounds: [] } as unknown as MatchData);
    fixture.detectChanges();
    expect(component.selectedMatchData).toBeUndefined();
  });

  it('shows an error with Retry when the scorecard fails to load', () => {
    pick();
    match.fail();
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load scorecard");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(match.state.retry).toHaveBeenCalled();
  });
});
