import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject, Subject } from 'rxjs';

import { TournamentHomeComponent } from './tournament-home.component';
import { TournamentsService } from '../tournaments.service';
import {
  TournamentDivision,
  TournamentInfo,
  TournamentStandings,
  TournamentStatistics,
  TournamentTeam,
} from 'src/app/shared/tournament.model';
import { stubResizeObserver } from 'src/app/testing/component-testing';

/**
 * Tournament home loads each section on its own (#281): every card shows its title and a skeleton
 * until its own request comes back, instead of the page waiting on all five behind a spinner.
 */
describe('TournamentHomeComponent', () => {
  let fixture: ComponentFixture<TournamentHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;

  let info$: Subject<TournamentInfo>;
  let divisions$: Subject<TournamentDivision[]>;
  let teams$: Subject<TournamentTeam[]>;
  let standings$: Subject<TournamentStandings>;
  let statistics$: Subject<TournamentStatistics>;
  let service: Record<string, ReturnType<typeof vi.fn>>;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '8' });
    info$ = new Subject();
    divisions$ = new Subject();
    teams$ = new Subject();
    standings$ = new Subject();
    statistics$ = new Subject();

    service = {
      getInfo: vi.fn(),
      getInfoUpdateListener: vi.fn(() => info$),
      getDivisions: vi.fn(),
      getDivisionsUpdateListener: vi.fn(() => divisions$),
      getTeams: vi.fn(),
      getTeamsUpdateListener: vi.fn(() => teams$),
      getStandings: vi.fn(),
      getStandingsUpdateListener: vi.fn(() => standings$),
      getStatistics: vi.fn(),
      getStatisticsUpdateListener: vi.fn(() => statistics$),
      getRoundsForTeam: vi.fn(),
      getRoundsForTeamUpdateListener: vi.fn(() => new Subject()),
    };

    TestBed.configureTestingModule({
      imports: [TournamentHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
        { provide: TournamentsService, useValue: service },
      ],
    });
    fixture = TestBed.createComponent(TournamentHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();
  const sections = [
    'Loading tournament',
    'Loading standings',
    'Loading divisions',
    'Loading teams',
    'Loading statistics',
  ];

  it('shows every section with a skeleton before anything loads', () => {
    expect(service['getInfo']).toHaveBeenCalledWith('8');
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    for (const title of ['Standings', 'Divisions', 'Teams', 'Statistics']) {
      expect(el.textContent).toContain(title);
    }
    for (const label of sections) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it('fills in each section as its own data arrives', () => {
    teams$.next([{ team_id: 1, name: 'Fore Play', golfers: [] } as unknown as TournamentTeam]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('Fore Play');
    expect(busy('Loading tournament')).not.toBeNull();
    expect(busy('Loading standings')).not.toBeNull();

    info$.next({ id: 8, name: 'Spring Scramble', year: 2027 } as TournamentInfo);
    render();
    expect(busy('Loading tournament')).toBeNull();
    expect(el.textContent).toContain('Spring Scramble (2027)');

    standings$.next({ tournament_id: 8, teams: [], golfers: [] });
    statistics$.next({ tournament_id: 8, golfers: [] });
    divisions$.next([]);
    render();
    for (const label of sections) {
      expect(busy(label), label).toBeNull();
    }
  });

  it('goes back to skeletons when switching to another tournament', () => {
    info$.next({ id: 8, name: 'Spring Scramble', year: 2027 } as TournamentInfo);
    render();

    params$.next({ id: '9' });
    render();

    expect(service['getInfo']).toHaveBeenLastCalledWith('9');
    expect(el.textContent).not.toContain('Spring Scramble');
    expect(busy('Loading tournament')).not.toBeNull();
  });
});
