import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { TournamentHomeComponent } from './tournament-home.component';
import { TournamentsService } from '../tournaments.service';
import {
  TournamentDivision,
  TournamentInfo,
  TournamentStandings,
  TournamentStatistics,
  TournamentTeam,
  TournamentTeamRound,
} from 'src/app/shared/tournament.model';
import {
  FakeRequestState,
  fakeRequestState,
  stubResizeObserver,
} from 'src/app/testing/component-testing';
import { RoundData } from 'src/app/shared/round.model';

/**
 * Tournament home loads each section on its own (#281): every card shows its title and a skeleton
 * until its own request comes back, instead of the page waiting on all five behind a spinner.
 */
describe('TournamentHomeComponent', () => {
  let fixture: ComponentFixture<TournamentHomeComponent>;
  let el: HTMLElement;
  let params$: BehaviorSubject<Record<string, string>>;

  let info: FakeRequestState<TournamentInfo>;
  let divisions: FakeRequestState<TournamentDivision[]>;
  let teams: FakeRequestState<TournamentTeam[]>;
  let standings: FakeRequestState<TournamentStandings>;
  let statistics: FakeRequestState<TournamentStatistics>;
  let teamRounds: FakeRequestState<RoundData[]>;
  let teamTrackRounds: FakeRequestState<TournamentTeamRound[]>;
  let service: Record<string, ReturnType<typeof vi.fn>>;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    params$ = new BehaviorSubject<Record<string, string>>({ id: '8' });
    info = fakeRequestState();
    divisions = fakeRequestState();
    teams = fakeRequestState();
    standings = fakeRequestState();
    statistics = fakeRequestState();
    teamRounds = fakeRequestState({ loading: false });
    teamTrackRounds = fakeRequestState({ loading: false });

    service = {
      getInfo: vi.fn(() => info.start()),
      getDivisions: vi.fn(() => divisions.start()),
      getTeams: vi.fn(() => teams.start()),
      getStandings: vi.fn(() => standings.start()),
      getStatistics: vi.fn(() => statistics.start()),
      getRoundsForTeam: vi.fn(() => teamRounds.start()),
      getTeamTrackRounds: vi.fn(() => teamTrackRounds.start()),
    };

    TestBed.configureTestingModule({
      imports: [TournamentHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: params$ } },
        {
          provide: TournamentsService,
          useValue: {
            ...service,
            info: info.state,
            divisions: divisions.state,
            teams: teams.state,
            standings: standings.state,
            statistics: statistics.state,
            teamRounds: teamRounds.state,
            teamTrackRounds: teamTrackRounds.state,
          },
        },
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
    teams.respond([{ team_id: 1, name: 'Fore Play', golfers: [] } as unknown as TournamentTeam]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('Fore Play');
    expect(busy('Loading tournament')).not.toBeNull();
    expect(busy('Loading standings')).not.toBeNull();

    info.respond({ id: 8, name: 'Spring Scramble', year: 2027 } as TournamentInfo);
    render();
    expect(busy('Loading tournament')).toBeNull();
    expect(el.textContent).toContain('Spring Scramble (2027)');

    standings.respond({ tournament_id: 8, teams: [], golfers: [] });
    statistics.respond({ tournament_id: 8, golfers: [] });
    divisions.respond([]);
    render();
    for (const label of sections) {
      expect(busy(label), label).toBeNull();
    }
  });

  it('goes back to skeletons when switching to another tournament', () => {
    info.respond({ id: 8, name: 'Spring Scramble', year: 2027 } as TournamentInfo);
    render();

    params$.next({ id: '9' });
    render();

    expect(service['getInfo']).toHaveBeenLastCalledWith('9');
    expect(el.textContent).not.toContain('Spring Scramble');
    expect(busy('Loading tournament')).not.toBeNull();
  });

  it('shows an error with Retry in just the section that failed', () => {
    standings.fail();
    info.respond({ id: 8, name: 'Spring Scramble', year: 2027 } as TournamentInfo);
    render();

    const alerts = Array.from(el.querySelectorAll('[role="alert"]'));
    expect(alerts.map((a) => a.textContent?.trim())).toEqual([
      expect.stringContaining("Couldn't load standings"),
    ]);
    expect(el.textContent).toContain('Spring Scramble');
    expect(busy('Loading teams')).not.toBeNull();

    (alerts[0].querySelector('button') as HTMLButtonElement).click();
    expect(standings.state.retry).toHaveBeenCalled();
  });

  it("shows an error for a picked team's scorecard that fails to load", () => {
    fixture.componentInstance.onTeamSelected(3);
    teamRounds.fail();
    render();
    expect(service['getRoundsForTeam']).toHaveBeenCalledWith(3);
    expect(el.textContent).toContain("Couldn't load this team's scorecard");
  });

  it("loads the picked team's scores on each track from the API", () => {
    fixture.componentInstance.onTeamSelected(3);
    expect(service['getTeamTrackRounds']).toHaveBeenCalledWith(8, 3);
  });

  it("shows an error for a picked team's scores that fail to load", () => {
    fixture.componentInstance.onTeamSelected(3);
    teamTrackRounds.fail();
    render();
    expect(el.textContent).toContain("Couldn't load this team's scores");
  });
});
