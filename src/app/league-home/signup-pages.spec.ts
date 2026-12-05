import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Type, WritableSignal, signal } from '@angular/core';
import { provideRouter } from '@angular/router';

import { FlightSignupComponent } from 'src/app/flights/flight-signup/flight-signup.component';
import { TournamentSignupComponent } from 'src/app/tournaments/tournament-signup/tournament-signup.component';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { AuthService } from 'src/app/auth/auth.service';
import { User } from 'src/app/shared/user.model';
import { Golfer } from 'src/app/shared/golfer.model';
import {
  FakeRequestState,
  fakeRequestState,
  fakeSeasonsService,
} from 'src/app/testing/component-testing';

/**
 * Sign-up pages: once an event is picked, its teams and divisions cards show their own skeletons
 * until their data arrives, and go back to skeletons when a different event is picked.
 */
const day = 24 * 3600 * 1000;
const openEvent = (id: number, name: string) => ({
  id,
  name,
  year: 2027,
  logo_url: 'x.png',
  signup_start_date: new Date(Date.now() - day),
  signup_stop_date: new Date(Date.now() + 7 * day),
});

describe.each([
  {
    name: 'FlightSignupComponent',
    component: FlightSignupComponent as Type<unknown>,
    service: FlightsService,
    extraLists: ['Substitutes'],
  },
  {
    name: 'TournamentSignupComponent',
    component: TournamentSignupComponent as Type<unknown>,
    service: TournamentsService,
    extraLists: [],
  },
])('$name', ({ component, service, extraLists }) => {
  let fixture: ComponentFixture<unknown>;
  let el: HTMLElement;
  let golfers: FakeRequestState<Golfer[]>;
  /** Delivers a response for one of the service's lists ('List', 'Teams', ...). */
  let respond: (list: string, rows: object[]) => void;
  let user: WritableSignal<User | null>;
  let seasonsService: ReturnType<typeof fakeSeasonsService>;

  beforeEach(() => {
    user = signal<User | null>(null);
    seasonsService = fakeSeasonsService([{ year: 2027, is_active: true }]);
    golfers = fakeRequestState();
    const mock: Record<string, unknown> = {};
    const lists: Record<string, (rows: object[]) => void> = {};
    for (const list of ['List', 'Teams', 'FreeAgents', 'Divisions', ...extraLists]) {
      // e.g. getTeams() loads the service's `teams` RequestState
      const state = fakeRequestState<object[]>({ loading: false });
      mock[`get${list}`] = vi.fn(() => state.start());
      mock[list.charAt(0).toLowerCase() + list.slice(1)] = state.state;
      lists[list] = (rows) => state.respond(rows);
    }
    respond = (list, rows) => lists[list](rows);
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideRouter([]),
        { provide: service, useValue: mock },
        { provide: SeasonsService, useValue: seasonsService },
        {
          provide: GolfersService,
          useValue: { getAllGolfers: vi.fn(), allGolfers: golfers.state },
        },
        { provide: AuthService, useValue: { user } },
      ],
    });
    fixture = TestBed.createComponent(component);
    el = fixture.nativeElement;
    fixture.detectChanges();
    respond('List', [openEvent(1, 'Monday'), openEvent(2, 'Tuesday')]);
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const pick = (name: string) => {
    const item = Array.from(
      el.querySelectorAll<HTMLElement>('p-dataview [aria-hidden="true"]'),
    ).find((i) => i.textContent?.includes(name))!;
    item.click();
    fixture.detectChanges();
  };

  it('shows the teams and divisions cards with skeletons as soon as an event is picked', () => {
    pick('Monday');
    expect(busy('Loading teams')).not.toBeNull();
    expect(busy('Loading divisions')).not.toBeNull();

    respond('Teams', []);
    respond('Divisions', []);
    fixture.detectChanges();
    expect(busy('Loading teams')).toBeNull();
    expect(busy('Loading divisions')).toBeNull();
  });

  it('goes back to skeletons when a different event is picked', () => {
    pick('Monday');
    respond('Teams', []);
    respond('Divisions', []);
    fixture.detectChanges();

    pick('Tuesday');
    expect(busy('Loading teams')).not.toBeNull();
    expect(busy('Loading divisions')).not.toBeNull();
  });

  it("shows an error with Retry when the golfer list can't load", () => {
    pick('Monday');
    golfers.fail();
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load golfers for sign-up");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(golfers.state.retry).toHaveBeenCalled();
  });

  it('lets only a logged-in admin open an event whose sign-up has closed', () => {
    const closed = { ...openEvent(3, 'Closed'), signup_stop_date: new Date(Date.now() - day) };
    respond('List', [closed]);
    fixture.detectChanges();

    // An admin who logs out loses the override straight away.
    user.set({ is_admin: true } as User);
    fixture.detectChanges();
    user.set(null);
    fixture.detectChanges();
    pick('Closed');
    expect(busy('Loading teams')).toBeNull();

    user.set({ is_admin: true } as User);
    fixture.detectChanges();
    pick('Closed');
    expect(busy('Loading teams')).not.toBeNull();
  });

  it("shows an error with Retry in place of the list when the seasons can't load", () => {
    seasonsService.start();
    seasonsService.fail();
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load seasons");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(seasonsService.seasons.retry).toHaveBeenCalled();
  });
});
