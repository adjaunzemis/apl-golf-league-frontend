import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Type, WritableSignal, signal } from '@angular/core';
import { provideRouter } from '@angular/router';

import { FlightsDashboardComponent } from 'src/app/flights/flights-dashboard/flights-dashboard.component';
import { TournamentsDashboardComponent } from 'src/app/tournaments/tournaments-dashboard/tournaments-dashboard.component';
import { OfficersDashboardComponent } from 'src/app/officers/officers-dashboard/officers-dashboard.component';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { OfficersService } from 'src/app/officers/officers.service';
import { AuthService } from 'src/app/auth/auth.service';
import { User } from 'src/app/shared/user.model';
import { Season } from 'src/app/shared/season.model';
import { Committee, Officer } from 'src/app/shared/officer.model';
import { FakeRequestState, fakeRequestState } from 'src/app/testing/component-testing';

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
    error: "Couldn't load flights",
  },
  {
    name: 'TournamentsDashboardComponent',
    component: TournamentsDashboardComponent as Type<unknown>,
    service: TournamentsService,
    title: 'Tournaments',
    button: 'Organizers',
    label: 'Loading tournaments',
    error: "Couldn't load tournaments",
  },
])('$name loading (#282)', ({ component, service, title, button, label, error }) => {
  let fixture: ComponentFixture<unknown>;
  let el: HTMLElement;
  let getList: ReturnType<typeof vi.fn>;
  let respond: (rows: object[]) => void;
  let fail: () => void;
  let user: WritableSignal<User | null>;

  beforeEach(() => {
    user = signal<User | null>(null);
    const list = fakeRequestState<object[]>({ loading: false });
    getList = vi.fn(() => list.start());
    const mock = { getList, list: list.state };
    respond = (rows) => list.respond(rows);
    fail = () => list.fail();
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideRouter([]),
        { provide: service, useValue: mock },
        { provide: AuthService, useValue: { user } },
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

  it('shows an error with Retry when the list fails to load', () => {
    fail();
    fixture.detectChanges();
    expect(busy(el, label)).toBeNull();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(error);
  });

  it('shows Create only while an admin is logged in, following login and logout', () => {
    const createButton = () => el.querySelector('p-button[label="Create"]');
    expect(createButton()).toBeNull();

    user.set({ is_admin: true } as User);
    fixture.detectChanges();
    expect(createButton()).not.toBeNull();

    user.set(null);
    fixture.detectChanges();
    expect(createButton()).toBeNull();
  });
});

describe('OfficersDashboardComponent loading (#282)', () => {
  let fixture: ComponentFixture<OfficersDashboardComponent>;
  let el: HTMLElement;
  let officers: FakeRequestState<Officer[]>;

  beforeEach(() => {
    officers = fakeRequestState();
    TestBed.configureTestingModule({
      imports: [OfficersDashboardComponent],
      providers: [
        provideRouter([]),
        {
          provide: OfficersService,
          useValue: {
            officers: officers.state,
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
    officers.respond([
      { id: 1, name: 'Sam', role: 'President', committee: Committee.LEAGUE } as Officer,
    ]);
    fixture.detectChanges();
    expect(busy(el, 'Loading officers')).toBeNull();
    expect(el.textContent).toContain('President');
  });

  it('shows an error with Retry when the officers fail to load', () => {
    officers.fail();
    fixture.detectChanges();
    expect(busy(el, 'Loading officers')).toBeNull();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain("Couldn't load officers");
  });
});
