import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { LeagueHomeComponent } from './league-home.component';
import { SeasonsService } from '../seasons/seasons.service';
import { FlightsService } from '../flights/flights.service';
import { TournamentsService } from '../tournaments/tournaments.service';
import { OfficersService } from '../officers/officers.service';
import { AuthService } from '../auth/auth.service';
import { HighlightsService } from '../highlights/highlights.service';
import { NotificationService } from '../notifications/notification.service';
import { Highlight } from '../shared/highlight.model';
import { Season } from '../shared/season.model';
import { FlightInfo } from '../shared/flight.model';
import { TournamentInfo } from '../shared/tournament.model';
import { User } from '../shared/user.model';
import {
  FakeRequestState,
  fakeHighlightsService,
  fakeRequestState,
  fakeSeasonsService,
  mockNotificationService,
  stubResizeObserver,
} from '../testing/component-testing';

const seasons: Season[] = [
  { year: 2026, is_active: false },
  { year: 2027, is_active: true },
];

const flight = (id: number, year = 2027): FlightInfo =>
  ({
    id,
    year,
    name: `Flight ${id}`,
    course: 'Fairway Hills',
    secretary_email: `secretary${id}@example.com`,
    start_date: new Date(2027, 4, 3),
    weeks: 16,
  }) as FlightInfo;

const tournament = (id: number, date: Date, signups: [Date, Date]): TournamentInfo =>
  ({
    id,
    year: 2027,
    name: `Tournament ${id}`,
    date,
    signup_start_date: signups[0],
    signup_stop_date: signups[1],
    secretary_email: `organizer${id}@example.com`,
  }) as TournamentInfo;

describe('LeagueHomeComponent', () => {
  let harness: RouterTestingHarness;
  let seasonsService: ReturnType<typeof fakeSeasonsService>;
  let flights: FakeRequestState<FlightInfo[]>;
  let tournaments: FakeRequestState<TournamentInfo[]>;
  let getFlights: ReturnType<typeof vi.fn>;
  let getTournaments: ReturnType<typeof vi.fn>;
  let user: WritableSignal<User | null>;
  let highlightsService: ReturnType<typeof fakeHighlightsService>;

  beforeEach(() => {
    stubResizeObserver();
    // Today, for the schedule and tournament status; Date only, so the router's timers run
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 5, 15, 10));

    seasonsService = fakeSeasonsService();
    highlightsService = fakeHighlightsService();
    flights = fakeRequestState<FlightInfo[]>({ loading: false });
    tournaments = fakeRequestState<TournamentInfo[]>({ loading: false });
    getFlights = vi.fn(() => flights.start());
    getTournaments = vi.fn(() => tournaments.start());
    user = signal<User | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: LeagueHomeComponent }]),
        { provide: SeasonsService, useValue: seasonsService },
        { provide: FlightsService, useValue: { list: flights.state, getList: getFlights } },
        {
          provide: TournamentsService,
          useValue: { list: tournaments.state, getList: getTournaments },
        },
        {
          provide: OfficersService,
          useValue: {
            officers: fakeRequestState({ loading: false }).state,
            ensureOfficersList: vi.fn(),
          },
        },
        { provide: AuthService, useValue: { user } },
        { provide: HighlightsService, useValue: highlightsService },
        { provide: NotificationService, useValue: mockNotificationService() },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  async function open(url: string): Promise<LeagueHomeComponent> {
    harness = await RouterTestingHarness.create();
    return harness.navigateByUrl(url, LeagueHomeComponent);
  }

  async function settle(): Promise<void> {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  const el = () => harness.routeNativeElement as HTMLElement;
  const year = () => new URL(TestBed.inject(Router).url, 'http://x').searchParams.get('year');
  const links = (text: string) =>
    [...el().querySelectorAll('a')].filter((a) => a.textContent?.trim() === text);

  describe('highlights', () => {
    const eagle = {
      id: 1,
      kind: 'Eagle',
      golfer_name: 'Alex',
      week: 3,
      flight_name: 'Monday Flight',
      details: { hole: 4, par: 5, gross_score: 3 },
      occurred_on: '2027-05-18',
      hidden: false,
    } as Highlight;

    it("lists the season's, and leaves the panel out until there are any", async () => {
      await open('/?year=2026');
      seasonsService.respond(seasons);
      await settle();
      expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({ year: 2026, limit: 100 });
      highlightsService.respond([]);
      await settle();
      expect(el().textContent).not.toContain('Highlights');

      highlightsService.respond([eagle]);
      await settle();
      expect(el().textContent).toContain(
        'Alex made an eagle on hole 4, 3 on a par 5 in week 3 of Monday Flight',
      );
    });

    it('shows it to admins, for league-wide kudos', async () => {
      user.set({ is_admin: true } as User);
      await open('/?year=2026');
      seasonsService.respond(seasons);
      await settle();
      expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({
        year: 2026,
        limit: 100,
        include_hidden: true,
      });
      highlightsService.respond([]);
      await settle();
      expect(el().textContent).toContain('Manage');
    });
  });

  describe('season', () => {
    it('asks for the seasons and loads nothing until they arrive', async () => {
      const page = await open('/');
      expect(seasonsService.getSeasons).toHaveBeenCalled();
      expect(page.selectedSeason()).toBeUndefined();
      expect(getFlights).not.toHaveBeenCalled();
    });

    it('shows the active season when the URL names none, and puts it in the URL', async () => {
      const page = await open('/');
      seasonsService.respond(seasons);
      await settle();
      expect(page.selectedSeason()?.year).toBe(2027);
      expect(year()).toBe('2027');
    });

    it('shows the season in the URL', async () => {
      const page = await open('/?year=2026');
      seasonsService.respond(seasons);
      await settle();
      expect(page.selectedSeason()?.year).toBe(2026);
      expect(getFlights).toHaveBeenCalledWith(2026);
      expect(getTournaments).toHaveBeenCalledWith(2026);
    });

    it('falls back to the active season when the URL names an unknown year', async () => {
      const page = await open('/?year=1999');
      seasonsService.respond(seasons);
      await settle();
      expect(page.selectedSeason()?.year).toBe(2027);
      expect(year()).toBe('2027');
    });

    it('reloads the lists for another season, but not for another tab', async () => {
      const page = await open('/?year=2027');
      seasonsService.respond(seasons);
      await settle();
      expect(getFlights).toHaveBeenCalledTimes(1);

      await harness.navigateByUrl('/?year=2027&tab=rules');
      await settle();
      expect(getFlights).toHaveBeenCalledTimes(1);

      page.selectSeason(seasons[0]);
      await settle();
      expect(getFlights).toHaveBeenLastCalledWith(2026);
      expect(getTournaments).toHaveBeenLastCalledWith(2026);
    });

    it('shows an error with Retry in place of the picker when the seasons fail to load', async () => {
      await open('/');
      seasonsService.fail();
      await settle();
      expect(el().textContent).toContain("Couldn't load seasons");
      expect(el().querySelector('p-select')).toBeNull();
    });
  });

  describe('flights and tournaments', () => {
    beforeEach(async () => {
      await open('/?year=2027');
      seasonsService.respond(seasons);
      await settle();
    });

    it('shows skeletons inside the panels while the lists load', () => {
      expect(el().querySelector('[aria-busy="true"][aria-label="Loading flights"]')).not.toBeNull();
      expect(
        el().querySelector('[aria-busy="true"][aria-label="Loading tournaments"]'),
      ).not.toBeNull();
      expect(el().textContent).toContain('Flights');
      expect(el().textContent).toContain('Tournaments');
    });

    it('lists the flights with where their season is', async () => {
      flights.respond([flight(1), flight(2)]);
      await settle();
      expect(links('Flight 1')).toHaveLength(1);
      expect(el().textContent).toContain('Week 7 of 16');
    });

    it('ignores a list loaded for another season', async () => {
      flights.respond([flight(1, 2026)]);
      await settle();
      expect(links('Flight 1 (2026)')).toHaveLength(0);
      expect(links('Flight 1')).toHaveLength(0);
      expect(el().querySelector('[aria-label="Loading flights"]')).not.toBeNull();
    });

    it('emails every secretary and organizer, and shows the buttons only when there are any', async () => {
      flights.respond([flight(1), flight(2)]);
      tournaments.respond([]);
      await settle();
      const secretaries = links('Email secretaries')[0];
      expect(secretaries.getAttribute('href')).toBe(
        'mailto:secretary1@example.com;secretary2@example.com',
      );
      expect(links('Email organizers')).toHaveLength(0);
    });

    it('shows Create only to users who can edit, following login and logout', async () => {
      flights.respond([flight(1)]);
      tournaments.respond([]);
      await settle();
      expect(links('Create')).toHaveLength(0);

      user.set({ is_admin: false, edit_flights: true } as User);
      await settle();
      expect(links('Create').map((a) => a.getAttribute('href'))).toEqual(['/flight/create']);

      user.set({ is_admin: true } as User);
      await settle();
      expect(links('Create')).toHaveLength(2);

      user.set(null);
      await settle();
      expect(links('Create')).toHaveLength(0);
    });

    it('shows each tournament’s status, with a Sign up link while sign-ups are open', async () => {
      tournaments.respond([
        tournament(2, new Date(2027, 6, 18, 8), [new Date(2027, 5, 1), new Date(2027, 6, 10)]),
        tournament(1, new Date(2027, 5, 6, 8), [new Date(2027, 3, 1), new Date(2027, 4, 29)]),
      ]);
      await settle();
      const rows = [...el().querySelectorAll('app-league-tournaments tbody tr')];
      expect(rows.map((row) => row.querySelector('a')?.textContent?.trim())).toEqual([
        'Tournament 1',
        'Tournament 2',
      ]);
      expect(rows[0].textContent).toContain('Final');
      expect(rows[1].textContent).toContain('Sign-ups open');
      expect(rows[1].querySelector('a[aria-label="Sign up for Tournament 2"]')).not.toBeNull();
    });

    it('shows the next tournament for phones', async () => {
      tournaments.respond([
        tournament(1, new Date(2027, 5, 6, 8), [new Date(2027, 3, 1), new Date(2027, 4, 29)]),
        tournament(2, new Date(2027, 6, 18, 8), [new Date(2027, 5, 1), new Date(2027, 6, 10)]),
      ]);
      await settle();
      const panel = [...el().querySelectorAll('app-panel')].find((p) =>
        p.querySelector('h2')?.textContent?.includes('Next tournament'),
      )!;
      expect(panel.textContent).toContain('Tournament 2');
      expect(panel.textContent).toContain('Sign up');
    });

    it('shows an error with Retry in the panel whose list failed', async () => {
      flights.fail();
      tournaments.respond([]);
      await settle();
      expect(el().textContent).toContain("Couldn't load flights");
      expect(el().textContent).not.toContain("Couldn't load tournaments");
    });
  });
});
