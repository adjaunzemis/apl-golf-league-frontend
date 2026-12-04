import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { TeamHomeComponent } from './team-home.component';
import { TeamsService } from 'src/app/teams/teams.service';
import { FlightsService } from '../flights.service';
import { FlightTeamDataWithMatches } from 'src/app/shared/team.model';
import { FlightInfo, FlightStatistics } from 'src/app/shared/flight.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';
import {
  FakeRequestState,
  fakeRequestState,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * Team home loads each section on its own (#281). The team's own data comes first and starts the
 * flight requests; the roster and rounds fill in from it while the flight sections keep loading.
 */
describe('TeamHomeComponent', () => {
  let fixture: ComponentFixture<TeamHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;
  let teamData: FakeRequestState<FlightTeamDataWithMatches>;
  let states: Record<string, FakeRequestState<unknown>>;
  let flightsService: Record<string, ReturnType<typeof vi.fn>>;
  let teamsService: { getFlightTeamData: ReturnType<typeof vi.fn> };

  const team = {
    id: 12,
    flight_id: 4,
    name: 'Sand Baggers',
    year: 2027,
    golfers: [
      { golfer_id: 1, golfer_name: 'Pat Player', role: 'Player' },
      { golfer_id: 2, golfer_name: 'Cam Captain', role: 'Captain' },
    ] as TeamGolferData[],
    matches: [],
  } as FlightTeamDataWithMatches;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '12' });
    teamData = fakeRequestState();
    teamsService = { getFlightTeamData: vi.fn(() => teamData.start()) };
    states = {};
    flightsService = {};
    const provided: Record<string, unknown> = {};
    for (const name of ['Info', 'Standings', 'Statistics', 'Matches']) {
      const state = fakeRequestState<unknown>();
      states[name] = state;
      flightsService[`get${name}`] = vi.fn(() => state.start());
      provided[name.toLowerCase()] = state.state;
    }

    TestBed.configureTestingModule({
      imports: [TeamHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
        {
          provide: TeamsService,
          useValue: { ...teamsService, flightTeam: teamData.state },
        },
        { provide: FlightsService, useValue: { ...flightsService, ...provided } },
      ],
    });
    fixture = TestBed.createComponent(TeamHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();
  const sections = [
    'Loading team',
    'Loading roster',
    'Loading schedule',
    'Loading statistics',
    'Loading rounds',
  ];

  it('shows every section with a skeleton before anything loads', () => {
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    for (const title of ['Roster', 'Schedule', 'Statistics', 'Rounds']) {
      expect(el.textContent).toContain(title);
    }
    for (const label of sections) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it("fills in the roster and rounds from the team's data while the flight sections load", () => {
    teamData.respond(team);
    render();

    expect(flightsService['getInfo']).toHaveBeenCalledWith(4);
    expect(busy('Loading roster')).toBeNull();
    const roster = Array.from(el.querySelectorAll('app-team-roster tbody tr')).map(
      (row) => row.querySelector('td')?.textContent,
    );
    expect(roster).toEqual(['Cam Captain', 'Pat Player']); // sorted by role
    expect(busy('Loading rounds')).toBeNull();

    // The info card needs the flight as well as the team
    expect(busy('Loading team')).not.toBeNull();
    expect(busy('Loading schedule')).not.toBeNull();
    expect(busy('Loading statistics')).not.toBeNull();
  });

  it("keeps only this team's statistics and fills in the flight sections", () => {
    teamData.respond(team);
    render(); // the team arrives and its flight sections are requested
    states['Info'].respond({
      id: 4,
      name: 'Monday Flight',
      year: 2027,
      weeks: 18,
      start_date: new Date(2027, 3, 1),
    } as FlightInfo);
    states['Matches'].respond([]);
    states['Statistics'].respond({
      flight_id: 4,
      golfers: [{ golfer_team_id: 12 }, { golfer_team_id: 99 }],
    } as unknown as FlightStatistics);
    render();

    expect(el.textContent).toContain('Monday Flight (2027)');
    for (const label of sections) {
      expect(busy(label), label).toBeNull();
    }
    expect(fixture.componentInstance.statistics()?.golfers.length).toBe(1);
  });

  it("shows an error with Retry in every section when the team can't load", () => {
    teamData.fail();
    render();
    const alerts = Array.from(el.querySelectorAll('[role="alert"]')).map((a) => a.textContent);
    expect(alerts.join(' ')).toContain("Couldn't load team");
    expect(alerts.length).toBe(sections.length);
    for (const label of sections) {
      expect(busy(label), label).toBeNull();
    }
    expect(flightsService['getInfo']).not.toHaveBeenCalled();

    (el.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    expect(teamData.state.retry).toHaveBeenCalled();
  });

  it('shows an error in just the card whose flight section failed, retrying only that', () => {
    teamData.respond(team);
    render();
    states['Statistics'].fail();
    render();

    const alerts = Array.from(el.querySelectorAll('[role="alert"]'));
    expect(alerts.map((a) => a.textContent?.trim())).toEqual([
      expect.stringContaining("Couldn't load statistics"),
    ]);
    (alerts[0].querySelector('button') as HTMLButtonElement).click();
    expect(states['Statistics'].state.retry).toHaveBeenCalled();
    expect(teamData.state.retry).not.toHaveBeenCalled();
  });
});
