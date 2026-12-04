import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Select } from 'primeng/select';
import { BehaviorSubject, Subject, of } from 'rxjs';

import { GolferHomeComponent } from './golfer-home.component';
import { GolfersService } from '../golfers.service';
import { RoundsService } from 'src/app/rounds/rounds.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { GolferData, GolferStatistics, TeamGolferData } from 'src/app/shared/golfer.model';
import { RoundData } from 'src/app/shared/round.model';
import { FlightInfo } from 'src/app/shared/flight.model';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';
import { Season } from 'src/app/shared/season.model';

/**
 * Golfer home loads each section on its own (#281): the layout and season picker show straight
 * away, and each card shows a skeleton until its own request comes back.
 */
describe('GolferHomeComponent', () => {
  let fixture: ComponentFixture<GolferHomeComponent>;
  let el: HTMLElement;

  let golfer$: Subject<GolferData>;
  let scoringRecord$: Subject<ScoringRecordRound[]>;
  let statistics$: Subject<GolferStatistics>;
  let teams$: Subject<TeamGolferData[]>;
  let rounds$: Subject<RoundData[]>;
  let flights$: Subject<FlightInfo[]>;
  let tournaments$: Subject<TournamentInfo[]>;
  let golfersService: Record<string, ReturnType<typeof vi.fn>>;

  const seasons: Season[] = [
    { year: 2026, is_active: false },
    { year: 2027, is_active: true },
  ] as Season[];

  const golfer = { golfer_id: 7, name: 'Alice Smith', affiliation: 'APL Employee' } as GolferData;
  const team = {
    team_id: 3,
    team_name: 'Birdie Hunters',
    flight_id: 1,
    flight_name: 'Monday',
    year: 2027,
  } as TeamGolferData;

  beforeEach(() => {
    golfer$ = new Subject();
    scoringRecord$ = new Subject();
    statistics$ = new Subject();
    teams$ = new Subject();
    rounds$ = new Subject();
    flights$ = new Subject();
    tournaments$ = new Subject();

    golfersService = {
      getGolfer: vi.fn(),
      getGolferUpdateListener: vi.fn(() => golfer$),
      getGolferHandicapScoringRecord: vi.fn(),
      getGolferHandicapScoringRecordUpdateListener: vi.fn(() => scoringRecord$),
      getGolferStatistics: vi.fn(),
      getGolferStatisticsUpdateListener: vi.fn(() => statistics$),
      getGolferTeamData: vi.fn(),
      getGolferTeamDataUpdateListener: vi.fn(() => teams$),
    };

    TestBed.configureTestingModule({
      imports: [GolferHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: new BehaviorSubject({ id: '7' }) } },
        { provide: GolfersService, useValue: golfersService },
        { provide: SeasonsService, useValue: { getSeasons: () => of(seasons) } },
        {
          provide: RoundsService,
          useValue: { getRounds: vi.fn(), getRoundUpdateListener: () => rounds$ },
        },
        {
          provide: FlightsService,
          useValue: { getList: vi.fn(), getListUpdateListener: () => flights$ },
        },
        {
          provide: TournamentsService,
          useValue: { getList: vi.fn(), getListUpdateListener: () => tournaments$ },
        },
      ],
    });
    fixture = TestBed.createComponent(GolferHomeComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const busy = (label: string) => el.querySelector(`[aria-busy="true"][aria-label="${label}"]`);
  const render = () => fixture.detectChanges();

  it('requests the golfer and the active season straight away', () => {
    expect(golfersService['getGolfer']).toHaveBeenCalledWith(7, expect.any(Date));
    expect(golfersService['getGolferTeamData']).toHaveBeenCalledWith(7, 2027);
  });

  it('shows the layout and a skeleton for every section before anything loads', () => {
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    expect(el.querySelector('p-select')).not.toBeNull();
    expect(el.textContent).toContain('Teams');
    expect(el.textContent).toContain('Statistics');
    expect(el.textContent).toContain('Handicap');
    expect(el.textContent).toContain('Rounds');
    for (const label of [
      'Loading golfer',
      'Loading teams',
      'Loading statistics',
      'Loading handicap index',
      'Loading handicap scoring record',
      'Loading rounds',
    ]) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it('fills in each section as its own data arrives', () => {
    golfer$.next(golfer);
    render();
    expect(busy('Loading golfer')).toBeNull();
    expect(el.textContent).toContain('Alice Smith');
    expect(busy('Loading teams')).not.toBeNull(); // still waiting on its own request

    teams$.next([team]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('Birdie Hunters');
    expect(busy('Loading rounds')).not.toBeNull();
  });

  it("shows a team before the flight list arrives, with a placeholder for the flight's logo", () => {
    teams$.next([team]);
    render();
    expect(el.textContent).toContain('Birdie Hunters');
    expect(el.querySelector('app-golfer-teams img')).toBeNull();

    flights$.next([{ id: 1, logo_url: 'monday.png' } as FlightInfo]);
    render();
    expect(el.querySelector('app-golfer-teams img')?.getAttribute('src')).toBe('assets/monday.png');
  });

  it('renders the statistics and handicap cards once their data arrives', () => {
    // jsdom has no canvas, so Chart.js logs "can't acquire context"; the charts aren't under test.
    const chartError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    onTestFinished(() => chartError.mockRestore());
    const scoring = {
      avg_score: 45.25,
      avg_score_to_par: 9.25,
      avg_par_3_score: 4,
      avg_par_4_score: 5,
      avg_par_5_score: 6,
      num_aces: 0,
      num_albatrosses: 0,
      num_eagles: 0,
      num_birdies: 1,
      num_pars: 10,
      num_bogeys: 12,
      num_double_bogeys: 9,
      num_others: 4,
    };
    statistics$.next({
      num_rounds: 4,
      num_holes: 36,
      gross_scoring: scoring,
      net_scoring: scoring,
    } as GolferStatistics);
    golfer$.next({ ...golfer, handicap_index_data: { active_handicap_index: 12.3 } } as GolferData);
    scoringRecord$.next([
      { round_id: 1, date_played: new Date(2027, 4, 3), score_differential: 14.1 },
    ] as ScoringRecordRound[]);
    render();

    expect(busy('Loading statistics')).toBeNull();
    expect(el.textContent).toContain('45.3 (+9.3)');
    expect(el.textContent).toContain('Rounds Played');
    expect(busy('Loading handicap index')).toBeNull();
    expect(el.textContent).toContain('Index: 12.3');
    expect(busy('Loading handicap scoring record')).toBeNull();
    expect(el.querySelectorAll('app-golfer-handicap tbody tr').length).toBe(1);
  });

  it('shows an empty state, not a skeleton, when a section has no data', () => {
    teams$.next([]);
    rounds$.next([]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('No teams this season');
    expect(busy('Loading rounds')).toBeNull();
  });

  it('keeps the season picker and section headers while a new season loads', () => {
    teams$.next([team]);
    rounds$.next([]);
    render();

    fixture.componentInstance.selectedSeason = seasons[0];
    fixture.debugElement
      .query(By.directive(Select))
      .componentInstance.onChange.emit({ value: seasons[0] }); // as picking it in the dropdown does
    render();

    expect(golfersService['getGolferTeamData']).toHaveBeenLastCalledWith(7, 2026);
    expect(el.querySelector('p-select')).not.toBeNull();
    expect(el.textContent).toContain('Teams');
    expect(el.textContent).not.toContain('Birdie Hunters');
    expect(busy('Loading teams')).not.toBeNull();
    expect(busy('Loading rounds')).not.toBeNull();
  });
});
