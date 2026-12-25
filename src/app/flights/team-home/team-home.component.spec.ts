import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, map } from 'rxjs';

import { TeamHomeComponent } from './team-home.component';
import { TeamsService } from 'src/app/teams/teams.service';
import { FlightsService } from '../flights.service';
import { MatchesService } from 'src/app/matches/matches.service';
import { HighlightsService } from 'src/app/highlights/highlights.service';
import { AuthService } from 'src/app/auth/auth.service';
import { User } from 'src/app/shared/user.model';
import { FlightTeamDataWithMatches } from 'src/app/shared/team.model';
import { FlightInfo, FlightStandings, FlightStatistics } from 'src/app/shared/flight.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { NotificationService } from 'src/app/notifications/notification.service';
import {
  FakeRequestState,
  fakeHighlightsService,
  fakeRequestState,
  mockNotificationService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * The team page (#394) loads each panel on its own. The team comes first and starts the flight
 * requests; the roster and rounds fill in from it while the flight's sections keep loading.
 */
describe('TeamHomeComponent', () => {
  let fixture: ComponentFixture<TeamHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;
  let teamData: FakeRequestState<FlightTeamDataWithMatches>;
  let states: Record<string, FakeRequestState<unknown>>;
  let flightsService: Record<string, ReturnType<typeof vi.fn>>;
  let teamsService: { getFlightTeamData: ReturnType<typeof vi.fn> };
  let highlightsService: ReturnType<typeof fakeHighlightsService>;
  const user = signal<User | null>(null);

  const golfers = (captainEmail?: string, playerEmail?: string) =>
    [
      { golfer_id: 1, golfer_name: 'Pat Player', role: 'Player', golfer_email: playerEmail },
      { golfer_id: 2, golfer_name: 'Cam Captain', role: 'Captain', golfer_email: captainEmail },
    ] as TeamGolferData[];
  const team = (members = golfers()) =>
    ({
      id: 12,
      flight_id: 4,
      name: 'Sand Baggers',
      year: 2027,
      golfers: members,
      matches: [],
    }) as FlightTeamDataWithMatches;
  const info = {
    id: 4,
    name: 'Monday Flight',
    year: 2027,
    weeks: 3,
    num_teams: 4,
    start_date: new Date(2027, 3, 5),
  } as FlightInfo;
  const match = (
    id: number,
    week: number,
    score: [number, number] | null,
    home = 12,
    away = 20,
  ): MatchSummary => ({
    match_id: id,
    week,
    home_team_id: home,
    home_team_name: home === 12 ? 'Sand Baggers' : 'Pin Seekers',
    away_team_id: away,
    away_team_name: away === 12 ? 'Sand Baggers' : 'Pin Seekers',
    flight_name: 'Monday Flight',
    home_score: score?.[0] ?? null,
    away_score: score?.[1] ?? null,
  });

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '12' });
    teamData = fakeRequestState();
    teamsService = { getFlightTeamData: vi.fn(() => teamData.start()) };
    highlightsService = fakeHighlightsService();
    user.set(null);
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
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: params$,
            queryParamMap: params$.pipe(map(convertToParamMap)),
          },
        },
        { provide: TeamsService, useValue: { ...teamsService, flightTeam: teamData.state } },
        { provide: HighlightsService, useValue: highlightsService },
        { provide: AuthService, useValue: { user } },
        { provide: NotificationService, useValue: mockNotificationService() },
        { provide: FlightsService, useValue: { ...flightsService, ...provided } },
        {
          provide: MatchesService,
          useValue: { match: fakeRequestState().state, getMatch: vi.fn() },
        },
      ],
    });
    fixture = TestBed.createComponent(TeamHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();
  const mailtos = () =>
    Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]')).map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
  const panels = ['Loading team', 'Loading schedule', 'Loading statistics', 'Loading rounds'];

  it('shows every panel with a skeleton before anything loads', () => {
    expect(teamsService.getFlightTeamData).toHaveBeenCalledWith(12);
    for (const title of ['Schedule', 'Roster and stats', 'Rounds']) {
      expect(el.textContent).toContain(title);
    }
    for (const label of panels) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it("fills in the rounds from the team's data while the flight's sections load", () => {
    teamData.respond(team());
    render();

    expect(flightsService['getInfo']).toHaveBeenCalledWith(4);
    expect(el.querySelector('h1')?.textContent).toBe('Sand Baggers');
    expect(busy('Loading rounds')).toBeNull();
    expect(busy('Loading schedule')).not.toBeNull();
    expect(busy('Loading statistics')).not.toBeNull();
  });

  it('lists the whole roster, captain first, including golfers with no matches', () => {
    teamData.respond(team());
    render(); // the team arrives and its flight's sections are requested
    states['Statistics'].respond({
      flight_id: 4,
      golfers: [
        { golfer_id: 1, golfer_team_id: 12, num_matches: 2, gross_scoring: {}, net_scoring: {} },
        { golfer_team_id: 99 },
      ],
    } as unknown as FlightStatistics);
    render();

    const rows = Array.from(el.querySelectorAll('app-flight-statistics tbody tr')).map((row) =>
      Array.from(row.querySelectorAll('td')).map((td) => td.textContent?.trim()),
    );
    expect(rows.map((row) => row.slice(0, 2))).toEqual([
      ['Cam Captain', 'Captain'],
      ['Pat Player', 'Player'],
    ]);
    // No matches yet: dashes, not zeros
    expect(rows[0]).toContain('–');
    expect(fixture.componentInstance.statistics()?.golfers.length).toBe(1);
  });

  it('shows the position, average points and record once the flight loads', () => {
    teamData.respond(team());
    render();
    states['Info'].respond(info);
    states['Standings'].respond({
      flight_id: 4,
      teams: [{ team_id: 12, position: '2', avg_points: 6.5, points_won: 13, matches_played: 2 }],
    } as unknown as FlightStandings);
    states['Matches'].respond([
      match(1, 1, [7, 4]),
      match(2, 2, [5.5, 5.5], 20, 12),
      match(3, 3, null),
      match(4, 1, [9, 2], 20, 30), // another team's
    ]);
    render();

    const header = el.querySelector('app-page-header')!.textContent!.replace(/\s+/g, ' ');
    expect(header).toContain('Monday Flight 2027');
    expect(header).toContain('Position2 of 4');
    expect(header).toContain('Avg points6.50 13 total');
    expect(header).toContain('Record1-0-1 2 matches');
    expect(busy('Loading schedule')).toBeNull();
  });

  it('emails the captain and the team, hiding buttons with no address (#400)', () => {
    teamData.respond(team(golfers('cam@example.com', 'pat@example.com')));
    render();
    // Each is in the header and again on the phone's Info tab
    expect(mailtos()).toEqual([
      ['Email captain', 'mailto:cam@example.com'],
      ['Email team', 'mailto:pat@example.com;cam@example.com'],
      ['Email captain', 'mailto:cam@example.com'],
      ['Email team', 'mailto:pat@example.com;cam@example.com'],
    ]);

    teamData.respond(team(golfers()));
    render();
    expect(mailtos()).toEqual([]);
    expect(el.textContent).toContain('Cam Captain');
  });

  it("ignores another team's data until its own arrives", () => {
    teamData.respond({ ...team(), id: 99, name: 'Other Team' });
    render();
    expect(el.textContent).not.toContain('Other Team');
    expect(flightsService['getInfo']).not.toHaveBeenCalled();
  });

  it('reloads for another team, but not for another tab or scorecard', () => {
    params$.next({ id: '12', tab: 'rounds', match: '3' });
    render();
    expect(teamsService.getFlightTeamData).toHaveBeenCalledTimes(1);

    params$.next({ id: '13' });
    render();
    expect(teamsService.getFlightTeamData).toHaveBeenLastCalledWith(13);
  });

  it("shows an error with Retry in every panel when the team can't load", () => {
    teamData.fail();
    render();
    const alerts = Array.from(el.querySelectorAll('[role="alert"]')).map((a) => a.textContent);
    expect(alerts.join(' ')).toContain("Couldn't load team");
    expect(alerts.length).toBe(panels.length);
    expect(flightsService['getInfo']).not.toHaveBeenCalled();

    (el.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    expect(teamData.state.retry).toHaveBeenCalled();
  });

  it('shows an error in just the panel whose flight section failed, retrying only that', () => {
    teamData.respond(team());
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

  it("loads the team's highlights, and leaves the panel out when it has none", () => {
    expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({ team_id: 12 });
    highlightsService.respond([]);
    render();
    expect(el.textContent).not.toContain('Highlights');

    // Flight officers can add kudos, so they see it
    user.set({ edit_flights: true } as User);
    render();
    expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({
      team_id: 12,
      include_hidden: true,
    });
    highlightsService.respond([]);
    render();
    expect(el.textContent).toContain('Highlights');
    expect(el.textContent).toContain('Manage');
  });
});
