import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { FlightHomeComponent } from './flight-home.component';
import { FlightsService } from '../flights.service';
import {
  FlightInfo,
  FlightStandings,
  FlightStatistics,
  FlightTeam,
} from 'src/app/shared/flight.model';
import {
  FakeRequestState,
  fakeRequestState,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * Flight home loads each section on its own (#281): every card shows its title and a skeleton
 * until its own request comes back, instead of popping in and shifting the layout.
 */
describe('FlightHomeComponent', () => {
  let fixture: ComponentFixture<FlightHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;
  let states: Record<string, FakeRequestState<unknown>>;
  let service: Record<string, ReturnType<typeof vi.fn>>;

  const sections = [
    'Loading flight',
    'Loading standings',
    'Loading divisions',
    'Loading schedule',
    'Loading teams',
    'Loading statistics',
  ];
  const info = (name: string) =>
    ({ id: 4, name, year: 2027, weeks: 18, start_date: new Date(2027, 3, 1) }) as FlightInfo;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '4' });
    states = {};
    service = {};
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

    TestBed.configureTestingModule({
      imports: [FlightHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
        { provide: FlightsService, useValue: { ...service, ...provided } },
      ],
    });
    fixture = TestBed.createComponent(FlightHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();

  it('shows every section with a skeleton before anything loads', () => {
    expect(service['getInfo']).toHaveBeenCalledWith('4');
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    for (const title of ['Standings', 'Divisions', 'Schedule', 'Teams', 'Statistics']) {
      expect(el.textContent).toContain(title);
    }
    for (const label of sections) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it('fills in each section as its own data arrives', () => {
    states['Teams'].respond([
      { team_id: 1, name: 'Sand Baggers', golfers: [] } as unknown as FlightTeam,
    ]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('Sand Baggers');
    expect(busy('Loading flight')).not.toBeNull();

    states['Standings'].respond({ flight_id: 4, teams: [] } as unknown as FlightStandings);
    states['Statistics'].respond({ flight_id: 4, golfers: [] } as unknown as FlightStatistics);
    states['Divisions'].respond([]);
    render();
    expect(busy('Loading standings')).toBeNull();
    expect(busy('Loading statistics')).toBeNull();
    expect(busy('Loading divisions')).toBeNull();
    // The schedule needs the flight's dates as well as the matches
    states['Matches'].respond([]);
    render();
    expect(busy('Loading schedule')).not.toBeNull();

    states['Info'].respond(info('Monday Flight'));
    render();
    expect(busy('Loading flight')).toBeNull();
    expect(el.textContent).toContain('Monday Flight (2027)');
    expect(busy('Loading schedule')).toBeNull();
  });

  it('keeps standings that arrive before the flight info', () => {
    states['Standings'].respond({ flight_id: 4, teams: [] } as unknown as FlightStandings);
    states['Info'].respond(info('Monday Flight'));
    render();
    expect(busy('Loading standings')).toBeNull();
    expect(el.querySelector('app-flight-standings')).not.toBeNull();
  });

  it('hides standings for a playoff flight instead of loading them forever', () => {
    states['Info'].respond(info('Playoffs'));
    render();
    expect(el.querySelector('app-flight-standings')).toBeNull();
  });

  it('goes back to skeletons when switching to another flight', () => {
    states['Info'].respond(info('Monday Flight'));
    render();

    params$.next({ id: '5' });
    render();

    expect(service['getInfo']).toHaveBeenLastCalledWith('5');
    expect(el.textContent).not.toContain('Monday Flight');
    expect(busy('Loading flight')).not.toBeNull();
  });

  it('shows an error with Retry in just the section that failed', () => {
    states['Teams'].fail();
    states['Info'].respond(info('Monday Flight'));
    render();

    const alerts = Array.from(el.querySelectorAll('[role="alert"]'));
    expect(alerts.map((a) => a.textContent?.trim())).toEqual([
      expect.stringContaining("Couldn't load teams"),
    ]);
    expect(el.textContent).toContain('Monday Flight');

    (alerts[0].querySelector('button') as HTMLButtonElement).click();
    expect(states['Teams'].state.retry).toHaveBeenCalled();
  });

  it('shows a schedule error when the matches fail, retrying only them', () => {
    states['Info'].respond(info('Monday Flight'));
    states['Matches'].fail();
    render();
    const alert = el.querySelector('app-flight-schedule [role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load schedule");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(states['Matches'].state.retry).toHaveBeenCalled();
    expect(states['Info'].state.retry).not.toHaveBeenCalled();
  });
});
