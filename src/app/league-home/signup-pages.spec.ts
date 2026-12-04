import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Type } from '@angular/core';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';

import { FlightSignupComponent } from 'src/app/flights/flight-signup/flight-signup.component';
import { TournamentSignupComponent } from 'src/app/tournaments/tournament-signup/tournament-signup.component';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { AuthService } from 'src/app/auth/auth.service';
import { Golfer } from 'src/app/shared/golfer.model';
import { FakeRequestState, fakeRequestState } from 'src/app/testing/component-testing';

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
  const lists: Record<string, Subject<object[]>> = {};

  beforeEach(() => {
    golfers = fakeRequestState();
    const mock: Record<string, unknown> = {};
    for (const list of ['List', 'Teams', 'FreeAgents', 'Divisions', ...extraLists]) {
      lists[list] = new Subject();
      mock[`get${list}`] = vi.fn();
      mock[`get${list}UpdateListener`] = () => lists[list];
    }
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideRouter([]),
        { provide: service, useValue: mock },
        { provide: SeasonsService, useValue: { getActiveSeason: () => of({ year: 2027 }) } },
        {
          provide: GolfersService,
          useValue: { getAllGolfers: vi.fn(), allGolfers: golfers.state },
        },
        { provide: AuthService, useValue: { user: new BehaviorSubject(null) } },
      ],
    });
    fixture = TestBed.createComponent(component);
    el = fixture.nativeElement;
    fixture.detectChanges();
    lists['List'].next([openEvent(1, 'Monday'), openEvent(2, 'Tuesday')]);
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

    lists['Teams'].next([]);
    lists['Divisions'].next([]);
    fixture.detectChanges();
    expect(busy('Loading teams')).toBeNull();
    expect(busy('Loading divisions')).toBeNull();
  });

  it('goes back to skeletons when a different event is picked', () => {
    pick('Monday');
    lists['Teams'].next([]);
    lists['Divisions'].next([]);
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
});
