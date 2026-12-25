import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Select } from 'primeng/select';
import { BehaviorSubject } from 'rxjs';

import { GolferHomeComponent } from './golfer-home.component';
import { GolfersService } from '../golfers.service';
import { RoundsService } from 'src/app/rounds/rounds.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { HighlightsService } from 'src/app/highlights/highlights.service';
import { AuthService } from 'src/app/auth/auth.service';
import { Highlight } from 'src/app/shared/highlight.model';
import { GolferData, GolferStatistics, TeamGolferData } from 'src/app/shared/golfer.model';
import { RoundData } from 'src/app/shared/round.model';
import { FlightInfo } from 'src/app/shared/flight.model';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';
import { Season } from 'src/app/shared/season.model';
import {
  FakeRequestState,
  fakeHighlightsService,
  fakeRequestState,
  fakeSeasonsService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * Golfer home loads each section on its own (#281): the layout and season picker show straight
 * away, and each card shows a skeleton until its own request comes back.
 */
describe('GolferHomeComponent', () => {
  let fixture: ComponentFixture<GolferHomeComponent>;
  let el: HTMLElement;

  let golfer: FakeRequestState<GolferData>;
  let scoringRecord: FakeRequestState<ScoringRecordRound[]>;
  let statistics: FakeRequestState<GolferStatistics>;
  let teams: FakeRequestState<TeamGolferData[]>;
  let rounds: FakeRequestState<RoundData[]>;
  let flights: FakeRequestState<FlightInfo[]>;
  let tournaments: FakeRequestState<TournamentInfo[]>;
  let golfersService: Record<string, ReturnType<typeof vi.fn>>;
  let seasonsService: ReturnType<typeof fakeSeasonsService>;
  let highlightsService: ReturnType<typeof fakeHighlightsService>;

  const seasons: Season[] = [
    { year: 2026, is_active: false },
    { year: 2027, is_active: true },
  ] as Season[];

  const alice = { golfer_id: 7, name: 'Alice Smith', affiliation: 'APL Employee' } as GolferData;
  const team = {
    team_id: 3,
    team_name: 'Birdie Hunters',
    flight_id: 1,
    flight_name: 'Monday',
    year: 2027,
  } as TeamGolferData;

  beforeEach(() => {
    stubResizeObserver();
    golfer = fakeRequestState();
    scoringRecord = fakeRequestState();
    statistics = fakeRequestState();
    teams = fakeRequestState();
    rounds = fakeRequestState();
    flights = fakeRequestState();
    tournaments = fakeRequestState();

    seasonsService = fakeSeasonsService(seasons);
    highlightsService = fakeHighlightsService();
    golfersService = {
      resetGolferDetails: vi.fn(),
      getGolfer: vi.fn(() => golfer.start()),
      getGolferHandicapScoringRecord: vi.fn(() => scoringRecord.start()),
      getGolferStatistics: vi.fn(() => statistics.start()),
      getGolferTeamData: vi.fn(() => teams.start()),
    };

    TestBed.configureTestingModule({
      imports: [GolferHomeComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParams: new BehaviorSubject({ id: '7' }) } },
        {
          provide: GolfersService,
          useValue: {
            ...golfersService,
            golfer: golfer.state,
            golferScoringRecord: scoringRecord.state,
            golferStatistics: statistics.state,
            golferTeams: teams.state,
          },
        },
        { provide: SeasonsService, useValue: seasonsService },
        { provide: HighlightsService, useValue: highlightsService },
        { provide: AuthService, useValue: { user: signal(null) } },
        {
          provide: RoundsService,
          useValue: {
            getRounds: vi.fn(() => rounds.start()),
            resetRounds: vi.fn(),
            rounds: rounds.state,
          },
        },
        {
          provide: FlightsService,
          useValue: { getList: vi.fn(() => flights.start()), list: flights.state },
        },
        {
          provide: TournamentsService,
          useValue: { getList: vi.fn(() => tournaments.start()), list: tournaments.state },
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
    expect(golfersService['resetGolferDetails']).toHaveBeenCalled();
    expect(golfersService['getGolfer']).toHaveBeenCalledWith(7, expect.any(Date));
    expect(golfersService['getGolferTeamData']).toHaveBeenCalledWith(7, 2027);
  });

  it('shows the layout and a skeleton for every section before anything loads', () => {
    expect(el.querySelector('p-progress-spinner')).toBeNull();
    expect(el.querySelector('p-select')).not.toBeNull();
    expect(el.textContent).toContain('Teams');
    expect(el.textContent).toContain('Scoring');
    expect(el.textContent).toContain('Handicap trend');
    expect(el.textContent).toContain('Rounds');
    for (const label of [
      'Loading golfer',
      'Loading teams',
      'Loading scoring',
      'Loading handicap trend',
      'Loading index rounds',
      'Loading rounds',
    ]) {
      expect(busy(label), label).not.toBeNull();
    }
  });

  it('fills in each section as its own data arrives', () => {
    golfer.respond(alice);
    render();
    expect(busy('Loading golfer')).toBeNull();
    expect(el.textContent).toContain('Alice Smith');
    expect(busy('Loading teams')).not.toBeNull(); // still waiting on its own request

    teams.respond([team]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('Birdie Hunters');
    expect(busy('Loading rounds')).not.toBeNull();
  });

  it("shows a team before the flight list arrives, with a placeholder for the flight's logo", () => {
    teams.respond([team]);
    render();
    expect(el.textContent).toContain('Birdie Hunters');
    expect(el.querySelector('app-golfer-teams img')).toBeNull();

    flights.respond([{ id: 1, logo_url: 'monday.png' } as FlightInfo]);
    render();
    expect(el.querySelector('app-golfer-teams img')?.getAttribute('src')).toBe('assets/monday.png');
  });

  it('renders the averages, scoring and handicap once their data arrives', () => {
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
    statistics.respond({
      num_rounds: 4,
      num_holes: 36,
      gross_scoring: scoring,
      net_scoring: scoring,
    } as GolferStatistics);
    golfer.respond({
      ...alice,
      handicap_index_data: {
        active_handicap_index: 12.3,
        pending_handicap_index: 11.9,
        active_rounds: [
          { round_id: 1, date_played: new Date(2026, 8, 1), score_differential: 14.1 },
        ],
        pending_rounds: [],
      },
    } as unknown as GolferData);
    scoringRecord.respond([
      { round_id: 1, date_played: new Date(2027, 4, 3), score_differential: 14.1 },
    ] as ScoringRecordRound[]);
    render();

    const header = el.querySelector('app-page-header')!.textContent!.replace(/\s+/g, ' ');
    expect(header).toContain('Index 12.3 pending 11.9');
    expect(header).toContain('Avg gross 45.3 +9.3');
    expect(header).toContain('Rounds 4 36 holes');
    expect(busy('Loading scoring')).toBeNull();
    expect(el.querySelector('app-golfer-statistics')!.textContent).toContain('Birdies 1');
    expect(el.querySelector('app-golfer-statistics')!.textContent).toContain('Double+ 13');
    expect(busy('Loading handicap trend')).toBeNull();
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('1 round');

    // The rounds behind the index, from any season, show on request
    const toggle = el.querySelector<HTMLButtonElement>('app-golfer-handicap button')!;
    expect(toggle.textContent).toContain('Rounds in the index (1)');
    expect(el.querySelector('#golfer-index-rounds')).toBeNull();
    toggle.click();
    render();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('#golfer-index-rounds')!.textContent).toContain('9/1/26');
  });

  it('shows an empty state, not a skeleton, when a section has no data', () => {
    teams.respond([]);
    rounds.respond([]);
    render();
    expect(busy('Loading teams')).toBeNull();
    expect(el.textContent).toContain('No teams this season');
    expect(busy('Loading rounds')).toBeNull();
  });

  it('keeps the season picker and section headers while a new season loads', () => {
    teams.respond([team]);
    rounds.respond([]);
    render();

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

  describe('when a section fails to load', () => {
    const alert = (text: string) =>
      Array.from(el.querySelectorAll('[role="alert"]')).find((a) => a.textContent?.includes(text));

    it('shows a message with Retry in that section only', () => {
      teams.fail();
      render();
      expect(alert("Couldn't load teams")).toBeTruthy();
      expect(busy('Loading teams')).toBeNull();
      expect(busy('Loading scoring')).not.toBeNull(); // other sections carry on

      (alert("Couldn't load teams")!.querySelector('button') as HTMLButtonElement).click();
      render();
      expect(teams.state.retry).toHaveBeenCalled();
      expect(busy('Loading teams')).not.toBeNull();
    });

    it.each([
      ['golfer', () => golfer.fail(), "Couldn't load golfer"],
      ['statistics', () => statistics.fail(), "Couldn't load statistics"],
      ['scoring record', () => scoringRecord.fail(), "Couldn't load the handicap record"],
      ['rounds', () => rounds.fail(), "Couldn't load rounds"],
    ])('shows an error for the %s', (_name, fail, message) => {
      fail();
      render();
      expect(alert(message)).toBeTruthy();
    });

    it("drops the golfer skeletons when the golfer can't load", () => {
      golfer.fail();
      render();
      expect(busy('Loading golfer')).toBeNull();
      expect(busy('Loading index rounds')).toBeNull();
    });
  });

  it('loads the golfer without waiting for the season list, which shows its own error', () => {
    seasonsService.start(); // the season list not loaded yet
    fixture.destroy();
    golfersService['getGolfer'].mockClear();
    golfersService['getGolferTeamData'].mockClear();
    fixture = TestBed.createComponent(GolferHomeComponent);
    el = fixture.nativeElement;
    render();

    expect(golfersService['getGolfer']).toHaveBeenCalledWith(7, expect.any(Date));
    expect(golfersService['getGolferTeamData']).not.toHaveBeenCalled();

    seasonsService.fail();
    render();
    const alert = Array.from(el.querySelectorAll('[role="alert"]')).find((a) =>
      a.textContent?.includes("Couldn't load seasons"),
    )!;
    expect(alert).toBeDefined();
    expect(el.querySelector('p-select')).toBeNull();

    seasonsService.respond(seasons);
    render();
    expect(golfersService['getGolferTeamData']).toHaveBeenCalledWith(7, 2027);
  });

  it("shows the golfer's highlights in the season, and no panel when there are none", () => {
    expect(highlightsService.getHighlights).toHaveBeenLastCalledWith({ golfer_id: 7, year: 2027 });
    highlightsService.respond([]);
    render();
    expect(el.textContent).not.toContain('Highlights');

    highlightsService.respond([
      {
        id: 1,
        kind: 'Eagle',
        golfer_name: 'Alex',
        week: 3,
        flight_name: 'Monday',
        details: { hole: 4, par: 5, gross_score: 3 },
        occurred_on: '2027-05-18',
        hidden: false,
      } as Highlight,
    ]);
    render();
    expect(el.textContent).toContain(
      'Alex made an eagle on hole 4, 3 on a par 5 in week 3 of Monday',
    );
  });
});
