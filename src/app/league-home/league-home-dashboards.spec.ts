import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Type, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';

import { FlightsDashboardComponent } from 'src/app/flights/flights-dashboard/flights-dashboard.component';
import { TournamentsDashboardComponent } from 'src/app/tournaments/tournaments-dashboard/tournaments-dashboard.component';
import { OfficersDashboardComponent } from 'src/app/officers/officers-dashboard/officers-dashboard.component';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { OfficersService } from 'src/app/officers/officers.service';
import { AuthService } from 'src/app/auth/auth.service';
import { Season } from 'src/app/shared/season.model';
import { Committee, Officer } from 'src/app/shared/officer.model';
import { fakeRequestState } from 'src/app/testing/component-testing';

/**
 * The home page dashboards show a skeleton list, not a spinner, while their list loads (#282), and
 * keep their header and buttons visible throughout.
 */
const season2027 = { year: 2027, is_active: true } as Season;
const season2026 = { year: 2026, is_active: false } as Season;
const busy = (el: HTMLElement, label: string) =>
  el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);

describe.each([
  {
    name: 'FlightsDashboardComponent',
    component: FlightsDashboardComponent as Type<unknown>,
    service: FlightsService,
    title: 'Flights',
    button: 'Secretaries',
    label: 'Loading flights',
    signals: false,
    error: "Couldn't load flights",
  },
  {
    name: 'TournamentsDashboardComponent',
    component: TournamentsDashboardComponent as Type<unknown>,
    service: TournamentsService,
    title: 'Tournaments',
    button: 'Organizers',
    label: 'Loading tournaments',
    signals: true,
    error: "Couldn't load tournaments",
  },
])('$name loading (#282)', ({ component, service, title, button, label, signals, error }) => {
  let fixture: ComponentFixture<unknown>;
  let el: HTMLElement;
  let getList: ReturnType<typeof vi.fn>;
  let respond: (rows: object[]) => void;
  let fail: () => void;

  beforeEach(() => {
    // Services already on signals expose a RequestState; the rest still use an update listener.
    let mock: object;
    if (signals) {
      const list = fakeRequestState<object[]>({ loading: false });
      getList = vi.fn(() => list.start());
      mock = { getList, list: list.state };
      respond = (rows) => list.respond(rows);
      fail = () => list.fail();
    } else {
      const list$ = new Subject<object[]>();
      getList = vi.fn();
      mock = { getList, getListUpdateListener: () => list$ };
      respond = (rows) => list$.next(rows);
      fail = () => undefined;
    }
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideRouter([]),
        { provide: service, useValue: mock },
        { provide: AuthService, useValue: { user: new BehaviorSubject(null) } },
      ],
    });
    fixture = TestBed.createComponent(component);
    fixture.componentRef.setInput('season', season2027);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('shows the header and a skeleton list, not a spinner, while loading', () => {
    expect(getList).toHaveBeenCalledWith(2027);
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    expect(el.textContent).toContain(title);
    expect(el.textContent).toContain(button);
    expect(busy(el, label)).not.toBeNull();
  });

  it('replaces the skeleton with the list once it loads', () => {
    respond([{ id: 1, name: 'Monday', year: 2027, logo_url: 'x.png', course: 'Course' }]);
    fixture.detectChanges();
    expect(busy(el, label)).toBeNull();
    expect(el.textContent).toContain('Monday');
  });

  it('goes back to the skeleton when the season changes', () => {
    respond([{ id: 1, name: 'Monday', year: 2027, logo_url: 'x.png', course: 'Course' }]);
    fixture.detectChanges();

    fixture.componentRef.setInput('season', season2026);
    fixture.detectChanges();

    expect(getList).toHaveBeenLastCalledWith(2026);
    expect(busy(el, label)).not.toBeNull();
    expect(el.textContent).toContain(title);
  });

  it.runIf(signals)('shows an error with Retry when the list fails to load', () => {
    fail();
    fixture.detectChanges();
    expect(busy(el, label)).toBeNull();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(error);
  });
});

describe('OfficersDashboardComponent loading (#282)', () => {
  let fixture: ComponentFixture<OfficersDashboardComponent>;
  let el: HTMLElement;
  const officers = signal<Officer[]>([]);
  const loading = signal(true);

  beforeEach(() => {
    officers.set([]);
    loading.set(true);
    TestBed.configureTestingModule({
      imports: [OfficersDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: OfficersService,
          useValue: {
            officers: officers.asReadonly(),
            loading: loading.asReadonly(),
            getOfficersList: vi.fn(),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(OfficersDashboardComponent);
    fixture.componentRef.setInput('season', season2027);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('shows the header and placeholder officers, not a spinner, while loading', () => {
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    expect(el.textContent).toContain('Officers');
    expect(busy(el, 'Loading officers')).not.toBeNull();
  });

  it('shows the officers once they load', () => {
    officers.set([
      { id: 1, name: 'Sam', role: 'President', committee: Committee.LEAGUE } as Officer,
    ]);
    loading.set(false);
    fixture.detectChanges();
    expect(busy(el, 'Loading officers')).toBeNull();
    expect(el.textContent).toContain('President');
  });
});
