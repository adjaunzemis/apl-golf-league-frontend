import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, map } from 'rxjs';

import { FlightHomeComponent } from './flight-home.component';
import { FlightsService } from '../flights.service';
import { AuthService } from 'src/app/auth/auth.service';
import { MatchesService } from 'src/app/matches/matches.service';
import { HighlightsService } from 'src/app/highlights/highlights.service';
import { Highlight } from 'src/app/shared/highlight.model';
import { NotificationService } from 'src/app/notifications/notification.service';
import {
  FlightInfo,
  FlightStandings,
  FlightStatistics,
  FlightTeam,
} from 'src/app/shared/flight.model';
import { User } from 'src/app/shared/user.model';
import {
  FakeRequestState,
  fakeRequestState,
  mockNotificationService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * The flight page (#393) loads each panel on its own: every panel shows its title and a skeleton
 * until its own request comes back. Only a change of flight reloads it, not the phone tab.
 */
describe('FlightHomeComponent', () => {
  let fixture: ComponentFixture<FlightHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;
  let states: Record<string, FakeRequestState<unknown>>;
  let service: Record<string, ReturnType<typeof vi.fn>>;
  let getMatch: ReturnType<typeof vi.fn>;
  let highlights: FakeRequestState<Highlight[]>;
  let getHighlights: ReturnType<typeof vi.fn>;
  const user = signal<User | null>(null);

  const info = (name: string) =>
    ({
      id: 4,
      name,
      year: 2027,
      weeks: 18,
      num_teams: 4,
      start_date: new Date(2027, 3, 1),
      signup_start_date: new Date(2027, 1, 1),
      signup_stop_date: new Date(2027, 2, 1),
    }) as FlightInfo;
  const team = (name: string, email?: string) =>
    ({
      team_id: 1,
      name,
      golfers: [{ golfer_id: 1, name: 'Alex', email }],
    }) as unknown as FlightTeam;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '4' });
    states = {};
    service = {};
    user.set(null);
    const provided: Record<string, unknown> = {};
    for (const name of [
      'Info',
      'Divisions',
      'Teams',
      'Substitutes',
      'Standings',
      'Statistics',
      'Matches',
    ]) {
      // e.g. getTeams() loads the service's `teams` RequestState
      const state = fakeRequestState<unknown>();
      states[name] = state;
      service[`get${name}`] = vi.fn(() => state.start());
      provided[name.charAt(0).toLowerCase() + name.slice(1)] = state.state;
    }
    getMatch = vi.fn();
    highlights = fakeRequestState<Highlight[]>();
    getHighlights = vi.fn(() => highlights.start());

    TestBed.configureTestingModule({
      imports: [FlightHomeComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: params$,
            queryParamMap: params$.pipe(map(convertToParamMap)),
          },
        },
        { provide: FlightsService, useValue: { ...service, ...provided } },
        { provide: AuthService, useValue: { user } },
        { provide: MatchesService, useValue: { match: fakeRequestState().state, getMatch } },
        {
          provide: HighlightsService,
          useValue: { highlights: highlights.state, getHighlights, refresh: vi.fn() },
        },
        { provide: NotificationService, useValue: mockNotificationService() },
      ],
    });
    fixture = TestBed.createComponent(FlightHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();
  const mailtos = () =>
    Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]')).map((a) =>
      a.textContent?.trim(),
    );

  it('shows every panel with a skeleton before anything loads', () => {
    expect(service['getInfo']).toHaveBeenCalledWith(4);
    for (const title of ['Matches', 'Golfer stats', 'Standings']) {
      expect(el.textContent).toContain(title);
    }
    for (const label of [
      'Loading flight',
      'Loading matches',
      'Loading standings',
      'Loading statistics',
    ]) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it('fills in each panel as its own data arrives', () => {
    states['Standings'].respond({ flight_id: 4, teams: [] } as unknown as FlightStandings);
    states['Statistics'].respond({ flight_id: 4, golfers: [] } as unknown as FlightStatistics);
    render();
    expect(busy('Loading standings')).toBeNull();
    expect(busy('Loading statistics')).toBeNull();
    expect(busy('Loading flight')).not.toBeNull();

    // The matches need the flight's dates as well as the schedule
    states['Matches'].respond([]);
    render();
    expect(busy('Loading matches')).not.toBeNull();

    states['Info'].respond(info('Monday Flight'));
    render();
    expect(busy('Loading flight')).toBeNull();
    expect(el.querySelector('h1')?.textContent).toBe('Monday Flight 2027');
    expect(busy('Loading matches')).toBeNull();
  });

  it('shows a bracket in place of the standings for a playoff flight (#417)', () => {
    states['Info'].respond(info('Monday Flight Playoffs'));
    render();
    expect(el.querySelector('app-flight-standings')).toBeNull();
    expect(el.querySelector('app-playoff-bracket')).not.toBeNull();
    expect(fixture.componentInstance.tabs().map((t) => t.value)).toEqual([
      'bracket',
      'matches',
      'stats',
      'info',
    ]);
  });

  it('goes by is_playoff once the API sends it (backend #486), not the name', () => {
    states['Info'].respond({ ...info('Monday Flight Finals'), is_playoff: true });
    render();
    expect(el.querySelector('app-playoff-bracket')).not.toBeNull();

    states['Info'].respond({ ...info('Playoff Practice Flight'), is_playoff: false });
    render();
    expect(el.querySelector('app-playoff-bracket')).toBeNull();
    expect(el.querySelector('app-flight-standings')).not.toBeNull();
  });

  it('passes the seeds to the bracket, and lets flight officers set them', () => {
    states['Info'].respond({ ...info('Monday Flight Playoffs'), is_playoff: true });
    states['Teams'].respond([
      { ...team('Aces'), team_id: 1, seed: 2 },
      { ...team('Bogeys'), team_id: 2, seed: null },
    ]);
    render();
    expect([...fixture.componentInstance.seeds()]).toEqual([[1, 2]]);
    const seedsButton = () =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Seeds');
    expect(seedsButton()).toBeUndefined();

    user.set({ edit_flights: true } as User);
    render();
    seedsButton()!.click();
    expect(fixture.componentInstance.seedsOpen()).toBe(true);

    // Saved seeds reload the teams in place, and the highlights (an upset can come or go)
    service['getTeams'].mockClear();
    fixture.componentInstance.seedsSaved();
    expect(service['getTeams']).toHaveBeenCalledWith(4, { keepValue: true });
    expect(TestBed.inject(HighlightsService).refresh).toHaveBeenCalled();
  });

  it('keeps the standings for other flights', () => {
    states['Info'].respond(info('Monday Flight'));
    render();
    expect(el.querySelector('app-playoff-bracket')).toBeNull();
    expect(el.querySelector('app-flight-standings')).not.toBeNull();
  });

  it('reloads for another flight, but not for another tab', () => {
    states['Info'].respond(info('Monday Flight'));
    render();

    params$.next({ id: '4', tab: 'stats' });
    render();
    expect(service['getInfo']).toHaveBeenCalledTimes(1);

    params$.next({ id: '5' });
    render();
    expect(service['getInfo']).toHaveBeenLastCalledWith(5);
    expect(busy('Loading flight')).not.toBeNull();
  });

  it('shows an error with Retry in just the panel that failed', () => {
    states['Standings'].fail();
    states['Info'].respond(info('Monday Flight'));
    render();

    const alerts = Array.from(el.querySelectorAll('[role="alert"]'));
    expect(alerts.map((a) => a.textContent?.trim())).toEqual([
      expect.stringContaining("Couldn't load standings"),
    ]);
    (alerts[0].querySelector('button') as HTMLButtonElement).click();
    expect(states['Standings'].state.retry).toHaveBeenCalled();
  });

  it('shows a matches error when the schedule fails, retrying only it', () => {
    states['Info'].respond(info('Monday Flight'));
    states['Matches'].fail();
    render();
    const alert = el.querySelector('app-flight-matches [role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load matches");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(states['Matches'].state.retry).toHaveBeenCalled();
    expect(states['Info'].state.retry).not.toHaveBeenCalled();
  });

  it('offers Email flight only when someone on a team has an address (#400)', () => {
    states['Teams'].respond([team('Sand Baggers', '')]);
    render();
    expect(mailtos()).not.toContain('Email flight');

    states['Teams'].respond([team('Sand Baggers', 'alex@example.com')]);
    render();
    expect(mailtos()).toContain('Email flight');
  });

  it('opens the scorecard for the match in the URL', () => {
    expect(getMatch).not.toHaveBeenCalled();
    params$.next({ id: '4', match: '7' });
    render();
    expect(getMatch).toHaveBeenCalledWith(7);
    expect(service['getInfo']).toHaveBeenCalledTimes(1);
  });

  it('shows Edit only to flight officers', () => {
    states['Info'].respond(info('Monday Flight'));
    render();
    expect(el.querySelector('[aria-label="Edit flight"]')).toBeNull();

    user.set({ edit_flights: true } as User);
    render();
    expect(el.querySelector('[aria-label="Edit flight"]')).not.toBeNull();
  });

  it("loads the flight's highlights, hidden ones too for its officers", () => {
    expect(getHighlights).toHaveBeenLastCalledWith({ flight_id: 4 });
    expect(busy('Loading highlights')).not.toBeNull();
    highlights.respond([]);
    render();
    expect(el.textContent).toContain('No highlights yet');
    expect(el.textContent).not.toContain('Manage');

    user.set({ edit_flights: true } as User);
    render();
    expect(getHighlights).toHaveBeenLastCalledWith({ flight_id: 4, include_hidden: true });
    expect(el.textContent).toContain('Manage');

    // Another tab doesn't reload them
    getHighlights.mockClear();
    params$.next({ id: '4', tab: 'standings' });
    render();
    expect(getHighlights).not.toHaveBeenCalled();
  });
});
