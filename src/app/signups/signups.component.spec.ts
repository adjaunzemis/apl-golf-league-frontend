import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { SignupsComponent } from './signups.component';
import { routes } from '../app.routes';
import { SeasonsService } from '../seasons/seasons.service';
import { FlightsService } from '../flights/flights.service';
import { TournamentsService } from '../tournaments/tournaments.service';
import { GolfersService } from '../golfers/golfers.service';
import { TeamsService } from '../teams/teams.service';
import { AuthService } from '../auth/auth.service';
import { FlightInfo } from '../shared/flight.model';
import { TournamentInfo } from '../shared/tournament.model';
import { User } from '../shared/user.model';
import {
  FakeRequestState,
  fakeRequestState,
  fakeSeasonsService,
  mockNotificationService,
} from '../testing/component-testing';
import { NotificationService } from '../notifications/notification.service';

const window = (start: Date, stop: Date) => ({ signup_start_date: start, signup_stop_date: stop });
const OPEN = window(new Date(2027, 3, 1), new Date(2027, 3, 30));
const CLOSED = window(new Date(2027, 2, 1), new Date(2027, 2, 30));

const flight = (id: number, signups = OPEN, year = 2027): FlightInfo =>
  ({
    id,
    year,
    name: `Flight ${id}`,
    course: 'Fairway Hills',
    start_date: new Date(2027, 4, 3),
    weeks: 16,
    ...signups,
  }) as FlightInfo;
const tournament = (id: number, signups = OPEN): TournamentInfo =>
  ({
    id,
    year: 2027,
    name: `Tournament ${id}`,
    course: 'Turf Valley',
    date: new Date(2027, 6, id),
    ...signups,
  }) as TournamentInfo;

describe('SignupsComponent', () => {
  let harness: RouterTestingHarness;
  let seasonsService: ReturnType<typeof fakeSeasonsService>;
  let user: WritableSignal<User | null>;
  let flightsService: Record<string, unknown>;
  let tournamentsService: Record<string, unknown>;
  /** Every list the page reads, by service and name. */
  let states: Record<string, FakeRequestState<object[]>>;

  const fakeService = (prefix: string, lists: string[]) => {
    const service: Record<string, unknown> = {};
    for (const list of lists) {
      const state = fakeRequestState<object[]>({ loading: false });
      states[`${prefix}.${list}`] = state;
      service[list] = state.state;
      service[`get${list.charAt(0).toUpperCase()}${list.slice(1)}`] = vi.fn(() => state.start());
    }
    return service;
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 3, 10, 10));
    states = {};
    seasonsService = fakeSeasonsService([{ year: 2027, is_active: true }]);
    user = signal<User | null>(null);
    flightsService = fakeService('flights', [
      'list',
      'teams',
      'freeAgents',
      'substitutes',
      'divisions',
    ]);
    tournamentsService = fakeService('tournaments', ['list', 'teams', 'freeAgents', 'divisions']);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: SeasonsService, useValue: seasonsService },
        { provide: FlightsService, useValue: flightsService },
        { provide: TournamentsService, useValue: tournamentsService },
        {
          provide: GolfersService,
          useValue: {
            getAllGolfers: vi.fn(),
            allGolfers: fakeRequestState({ loading: false }).state,
          },
        },
        { provide: TeamsService, useValue: {} },
        { provide: NotificationService, useValue: mockNotificationService() },
        { provide: AuthService, useValue: { user } },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  const respond = (list: string, rows: object[]) => states[list].respond(rows);

  async function open(url: string): Promise<SignupsComponent> {
    harness = await RouterTestingHarness.create();
    const page = await harness.navigateByUrl(url, SignupsComponent);
    harness.detectChanges();
    return page;
  }

  async function settle(): Promise<void> {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  const el = () => harness.routeNativeElement as HTMLElement;
  const url = () => TestBed.inject(Router).url;
  const busy = (label: string) => el().querySelector(`[aria-busy="true"][aria-label="${label}"]`);

  /** The names of the page's button groups, from their `aria-labelledby`. */
  const groupNames = (root: HTMLElement) =>
    [...root.querySelectorAll('[role="group"]')].map(
      (group) => root.querySelector(`#${group.getAttribute('aria-labelledby')}`)?.textContent,
    );

  it('names the Tournaments / Flights picker', async () => {
    await open('/signups');
    expect(groupNames(el())).toContain('Sign up for');
  });

  it('loads the active season\u2019s flights and tournaments and shows tournaments first', async () => {
    const page = await open('/signups');
    expect(flightsService['getList']).toHaveBeenCalledWith(2027);
    expect(tournamentsService['getList']).toHaveBeenCalledWith(2027);
    expect(busy('Loading tournaments')).not.toBeNull();

    respond('tournaments.list', [tournament(2), tournament(1)]);
    await settle();
    expect(page.kind()).toBe('tournament');
    // By date
    expect(page.events()?.map((e) => e.name)).toEqual(['Tournament 1', 'Tournament 2']);
    expect(el().textContent).toContain('Pick a tournament to sign up for');
  });

  it("ignores a list another page loaded before this one asked for the season's", async () => {
    respond('flights.list', [flight(9, OPEN, 2026)]);
    seasonsService.start(); // the seasons are not loaded yet
    const page = await open('/signups?type=flights');
    expect(page.events()).toBeUndefined();
  });

  it('switches between tournaments and flights in the URL', async () => {
    const page = await open('/signups?tournament=1');
    page.selectKind('flight');
    await settle();
    expect(url()).toBe('/signups?type=flights');
  });

  describe('a link to one event', () => {
    it('opens its form and loads who has signed up', async () => {
      const page = await open('/signups?flight=2');
      respond('flights.list', [flight(1), flight(2)]);
      await settle();
      expect(page.selected()?.name).toBe('Flight 2');
      for (const list of ['Teams', 'FreeAgents', 'Substitutes', 'Divisions']) {
        expect(flightsService[`get${list}`]).toHaveBeenCalledWith(2);
      }
      expect(busy('Loading sign-up form')).not.toBeNull();

      respond('flights.divisions', [{ id: 10, name: 'Middle', gender: 'Men' }]);
      respond('flights.teams', []);
      await settle();
      expect(el().querySelector('app-team-form')).not.toBeNull();
      expect(el().textContent).toContain('No teams yet.');
    });

    it('offers Substitute only for a flight', async () => {
      const page = await open('/signups?tournament=1');
      respond('tournaments.list', [tournament(1)]);
      await settle();
      expect(page.joinOptions().map((o) => o.value)).toEqual(['team', 'free-agent']);
      expect(tournamentsService['getTeams']).toHaveBeenCalledWith(1);
      expect(flightsService['getSubstitutes']).not.toHaveBeenCalled();
    });

    it('explains a closed event and shows the list instead', async () => {
      const page = await open('/signups?flight=1');
      respond('flights.list', [flight(1, CLOSED)]);
      await settle();
      expect(page.selected()).toBeUndefined();
      expect(el().textContent).toContain('Sign-ups for Flight 1 closed March 30.');
      expect(flightsService['getTeams']).not.toHaveBeenCalled();
    });

    it('explains an event that is not in this season', async () => {
      await open('/signups?tournament=99');
      respond('tournaments.list', [tournament(1)]);
      await settle();
      expect(el().textContent).toContain("That tournament isn't in this season's sign-ups.");
    });

    it('opens a closed event for an admin or its editors', async () => {
      user.set({ edit_flights: true } as User);
      const page = await open('/signups?flight=1');
      respond('flights.list', [flight(1, CLOSED)]);
      await settle();
      expect(page.selected()?.id).toBe(1);

      // An editor of flights isn't an editor of tournaments
      await harness.navigateByUrl('/signups?tournament=1');
      respond('tournaments.list', [tournament(1, CLOSED)]);
      await settle();
      expect(page.selected()).toBeUndefined();
    });

    it("hides lists left from another event until this one's arrive", async () => {
      respond('flights.teams', [{ team_id: 5, name: 'Old team', golfers: [] }]);
      const page = await open('/signups?flight=1');
      respond('flights.list', [flight(1)]);
      await settle();
      expect(page.teams()).toBeUndefined();
    });

    it('starts each event on the team form, without a picked team', async () => {
      const page = await open('/signups?flight=1');
      respond('flights.list', [flight(1), flight(2)]);
      await settle();
      page.join.set('substitute');
      page.selectTeam({ team_id: 5, name: 'Aces', golfers: [] });
      expect(page.join()).toBe('team');
      page.join.set('free-agent');

      await harness.navigateByUrl('/signups?flight=2');
      await settle();
      expect(page.join()).toBe('team');
      expect(page.selectedTeam()).toBeNull();
    });

    it('reloads the lists after a sign-up, keeping them on screen', async () => {
      const page = await open('/signups?flight=1');
      respond('flights.list', [flight(1)]);
      await settle();
      page.refresh();
      expect(flightsService['getTeams']).toHaveBeenLastCalledWith(1, { keepValue: true });
      expect(flightsService['getFreeAgents']).toHaveBeenLastCalledWith(1, { keepValue: true });
      expect(flightsService['getSubstitutes']).toHaveBeenLastCalledWith(1, { keepValue: true });
    });
  });

  it("shows an error with Retry when the list can't load", async () => {
    await open('/signups?type=flights');
    states['flights.list'].fail();
    await settle();
    expect(el().textContent).toContain("Couldn't load flights");
  });

  it.each([
    ['/flight-signup', '/signups?type=flights'],
    ['/tournament-signup', '/signups?type=tournaments'],
  ])('redirects the old page %s', async (from, to) => {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(from);
    expect(url()).toBe(to);
  });
});
