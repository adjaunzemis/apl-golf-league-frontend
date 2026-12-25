import { ChangeDetectorRef } from '@angular/core';
import { ScoreDraftsService } from 'src/app/shared/score-entry/score-drafts.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';

import { FlightMatchCreateComponent } from './flight-match-create.component';
import { FlightsService } from '../flights.service';
import { CoursesService } from '../../courses/courses.service';
import { MatchesService } from '../../matches/matches.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { FlightData, FlightGolfer, FlightInfo } from '../../shared/flight.model';
import { Course } from '../../shared/course.model';
import { RoundData } from '../../shared/round.model';
import { MatchPreview, MatchPreviewInput, MatchSummary } from '../../shared/match.model';
import { TeamData } from '../../shared/team.model';
import { TeamGolferData } from '../../shared/golfer.model';
import { Tee } from '../../shared/tee.model';
import { Track } from '../../shared/track.model';
import {
  FakeRequestState,
  fakeRequestState,
  fakeSeasonsService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

describe('FlightMatchCreateComponent loading states', () => {
  let fixture: ComponentFixture<FlightMatchCreateComponent>;
  let component: FlightMatchCreateComponent;
  let el: HTMLElement;

  let flights: FakeRequestState<FlightInfo[]>;
  let flightDataState: FakeRequestState<FlightData>;
  let substitutes: FakeRequestState<FlightGolfer[]>;
  let courses: FakeRequestState<Course[]>;
  let courseDetails: FakeRequestState<Course>;
  let flightsService: Record<string, ReturnType<typeof vi.fn>>;
  let coursesService: Record<string, unknown>;
  let preview: FakeRequestState<MatchPreview>;
  let matchesService: Record<string, ReturnType<typeof vi.fn>>;

  const flightInfo = { id: 3, name: 'Monday', year: 2027 } as FlightInfo;
  const homeCourse = { id: 11, name: 'Diamond Ridge', year: 2027, tracks: [] } as unknown as Course;
  const flightData = {
    id: 3,
    name: 'Monday',
    year: 2027,
    course: 'Diamond Ridge',
    start_date: new Date('2027-05-03T00:00:00'),
    weeks: 2,
    teams: [],
    matches: [],
  } as unknown as FlightData;

  beforeEach(() => {
    stubResizeObserver();
    localStorage.clear(); // no score drafts from another test
    flights = fakeRequestState({ loading: false });
    flightDataState = fakeRequestState({ loading: false });
    substitutes = fakeRequestState({ loading: false });
    courses = fakeRequestState();
    courseDetails = fakeRequestState({ loading: false });
    preview = fakeRequestState({ loading: false });
    matchesService = {
      postMatchRounds: vi.fn(() => of({})),
      previewRounds: vi.fn(() => preview.start({ keepValue: true })),
      clearPreview: vi.fn(),
    };
    flightsService = {
      getList: vi.fn(() => flights.start()),
      getData: vi.fn(() => flightDataState.start()),
      getSubstitutes: vi.fn(() => substitutes.start()),
    };
    coursesService = {
      courses: courses.state,
      course: courseDetails.state,
      getCourses: vi.fn(),
      getCourse: vi.fn(() => courseDetails.start()),
    };

    TestBed.configureTestingModule({
      imports: [FlightMatchCreateComponent],
      providers: [
        {
          provide: FlightsService,
          useValue: {
            ...flightsService,
            list: flights.state,
            data: flightDataState.state,
            substitutes: substitutes.state,
          },
        },
        { provide: CoursesService, useValue: coursesService },
        {
          provide: MatchesService,
          useValue: { ...matchesService, preview: preview.state },
        },
        {
          provide: SeasonsService,
          useValue: fakeSeasonsService([{ year: 2027, is_active: true }]),
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) }, queryParams: of({}) },
        },
      ],
    });
    fixture = TestBed.createComponent(FlightMatchCreateComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const chooseFlight = () => {
    component.selectedFlightInfo = flightInfo;
    component.onSelectedFlightChanged({ value: flightInfo } as never);
    fixture.detectChanges();
  };

  it('shows the form, not a page spinner, while the flight and course lists load', () => {
    expect(component.loadingFlights()).toBe(true);
    expect(component.loadingCourses()).toBe(true);
    expect(el.textContent).toContain('Post flight scores');
    expect(el.querySelector('p-progress-spinner')).toBeNull();
  });

  it('tracks each list separately, so one arriving early does not end the other', () => {
    flights.respond([flightInfo]);
    fixture.detectChanges();

    expect(component.loadingFlights()).toBe(false);
    expect(component.loadingCourses()).toBe(true);
    expect(component.loadingAny()).toBe(true);
    expect(component.checkValidSelections()).toBe(false);

    courses.respond([homeCourse]);
    expect(component.loadingAny()).toBe(false);
  });

  it('keeps the page, with skeleton match rows, while a chosen flight loads', () => {
    courses.respond([homeCourse]);
    flights.respond([flightInfo]);
    chooseFlight();

    expect(flightsService['getData']).toHaveBeenCalledWith(3);
    expect(component.loadingFlight()).toBe(true);
    expect(el.textContent).toContain('Post flight scores');
    expect(el.querySelector('[aria-label="Loading matches"]')).not.toBeNull();

    flightDataState.respond(flightData);
    fixture.detectChanges();

    expect(component.loadingFlight()).toBe(false);
    expect(el.querySelector('[aria-label="Loading matches"]')).toBeNull();
    expect(el.textContent).toContain('No matches this week');
  });

  it('shows the current week in the Week select once the flight loads (#332)', async () => {
    courses.respond([homeCourse]);
    flights.respond([flightInfo]);
    chooseFlight();
    flightDataState.respond(flightData);
    fixture.detectChanges();
    await fixture.whenStable(); // ngModel writes the value asynchronously
    fixture.detectChanges();

    // The flight starts in the future, so the current week is week 1
    expect(component.selectedWeek).toBe(1);
    const week = el.querySelector('p-select[arialabel="Week"] [role="combobox"]')!;
    expect(week.textContent?.trim()).toBe(component.weekOptions[0]);
    expect(week.textContent?.trim()).toBe('1: May 3 - May 9');
  });

  it('treats holes not entered yet as incomplete, not out of range (#345)', () => {
    const round = (...scores: (number | null)[]) =>
      ({
        // The maximum the preview gives: 2 x par 4 with no strokes
        holes: scores.map((gross_score) => ({ gross_score, par: 4, max_gross_score: 8 })),
      }) as unknown as RoundData;
    const setRounds = (...rounds: RoundData[]) => {
      [
        component.team1Golfer1Round,
        component.team1Golfer2Round,
        component.team2Golfer1Round,
        component.team2Golfer2Round,
      ] = rounds;
    };

    // A new scorecard: every hole 0
    setRounds(round(0, 0), round(0, 0), round(0, 0), round(0, 0));
    expect(component.hasEmptyHoleScores()).toBe(true);
    expect(component.hasOutOfRangeHoleScores()).toBe(false);
    expect(component.isMatchDataInvalid()).toBe(true);

    // Partly entered, one input cleared, all in range
    setRounds(round(4, 5), round(3, null), round(0, 8), round(4, 4));
    expect(component.hasOutOfRangeHoleScores()).toBe(false);

    // 9 is above 2 x par 4
    setRounds(round(4, 9), round(3, 0), round(4, 4), round(4, 4));
    expect(component.hasOutOfRangeHoleScores()).toBe(true);
    expect(component.hasEmptyHoleScores()).toBe(true);

    // Every hole entered and in range: only the other selections decide
    setRounds(round(4, 5), round(3, 8), round(1, 4), round(4, 4));
    expect(component.hasEmptyHoleScores()).toBe(false);
    expect(component.hasOutOfRangeHoleScores()).toBe(false);
  });

  it("selects the flight's home course once the course list arrives, even if the flight came first", () => {
    flights.respond([flightInfo]);
    chooseFlight();
    flightDataState.respond(flightData);
    fixture.detectChanges(); // applied from an effect
    expect(coursesService['getCourse']).not.toHaveBeenCalled();

    courses.respond([homeCourse]);
    fixture.detectChanges();

    expect(component.selectedCourseInfo).toBe(homeCourse);
    expect(coursesService['getCourse']).toHaveBeenCalledWith(11);
    expect(component.loadingCourse()).toBe(true);

    courseDetails.respond(homeCourse);
    expect(component.loadingCourse()).toBe(false);
    fixture.detectChanges();
    expect(component.selectedCourse).toBe(homeCourse);
  });

  it('shows an error with Retry when the course list fails to load', () => {
    courses.fail();
    fixture.detectChanges();
    expect(component.loadingCourses()).toBe(false);
    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load courses");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(courses.state.retry).toHaveBeenCalled();
  });

  it("adds the flight's substitutes to its teams once, without changing the service's data", () => {
    const team = { id: 1, name: 'Birdies', year: 2027, golfers: [] };
    const withTeam = { ...flightData, teams: [team] } as unknown as FlightData;
    courses.respond([homeCourse]);
    flights.respond([flightInfo]);
    chooseFlight();
    flightDataState.respond(withTeam);
    fixture.detectChanges();
    expect(flightsService['getSubstitutes']).toHaveBeenCalledWith(3);

    const sub = { golfer_id: 9, name: 'Sam Sub', division: 'Middle' } as FlightGolfer;
    substitutes.respond([sub]);
    fixture.detectChanges();
    substitutes.respond([sub]); // e.g. a refresh of the same list
    fixture.detectChanges();

    const golfers = component.selectedFlight.teams?.[0]?.golfers ?? [];
    expect(golfers.map((g) => g.golfer_name)).toEqual(['Sam Sub']);
    expect(team.golfers).toEqual([]); // the service's copy is untouched
  });

  describe('scoring from the server (backend #433, #434)', () => {
    const holes = [1, 2, 3].map((number) => ({
      id: 100 + number,
      number,
      par: 4,
      yardage: 400,
      stroke_index: number * 2 - 1,
    }));
    const tee = { id: 7, name: 'White', gender: "Men's", rating: 35, slope: 120, holes } as Tee;
    const golfer = (golfer_id: number, team: TeamData) =>
      ({ golfer_id, golfer_name: `Golfer ${golfer_id}`, team_id: team.id }) as TeamGolferData;
    const home = { id: 1, name: 'Home', golfers: [] } as unknown as TeamData;
    const away = { id: 2, name: 'Away', golfers: [] } as unknown as TeamData;

    /** Selects two golfers on each team, all on one tee, and generates the scorecard. */
    const generate = () => {
      component.selectedCourse = homeCourse;
      component.selectedTrack = { id: 1, name: 'Front', tees: [tee] } as unknown as Track;
      component.selectedTeam1 = home;
      component.selectedTeam1Golfer1 = golfer(11, home);
      component.selectedTeam1Golfer2 = golfer(12, home);
      component.selectedTeam2 = away;
      component.selectedTeam2Golfer1 = golfer(21, away);
      component.selectedTeam2Golfer2 = golfer(22, away);
      component.selectedTeam1Golfer1Tee = tee;
      component.selectedTeam1Golfer2Tee = tee;
      component.selectedTeam2Golfer1Tee = tee;
      component.selectedTeam2Golfer2Tee = tee;
      component.createMatchRounds();
    };

    /** A preview of the generated card: golfer 11 plays to 3, the home team gets 1 stroke. */
    const previewOf = (golferIds = [11, 12, 21, 22]): MatchPreview => ({
      match_id: null,
      rounds: golferIds.map((id, i) => ({
        team_id: i < 2 ? 1 : 2,
        golfer_ids: [id],
        tee_id: 7,
        playing_handicap: id === 11 ? 3 : 0,
        holes: holes.map((h) => ({
          number: h.number,
          par: h.par,
          stroke_index: h.stroke_index,
          gross_score: 0,
          handicap_strokes: id === 11 && h.number < 3 ? 1 : 0,
          adjusted_gross_score: 0,
          net_score: 0,
          max_gross_score: 8,
          is_valid: false,
        })),
        is_valid: false,
      })),
      hole_results: holes.map((h) => ({
        home_team_gross_score: 9,
        home_team_net_score: h.number === 1 ? 8 : 9,
        home_team_handicap_strokes: h.number === 1 ? 1 : 0,
        away_team_gross_score: 10,
        away_team_net_score: 10,
        away_team_handicap_strokes: 0,
        winner: 'Home',
      })),
      is_valid: true,
      home_score: 5,
      away_score: 0,
      winner: 'Home',
      winner_team_id: 1,
    });

    afterEach(() => vi.useRealTimers());

    it('asks the server for handicaps and strokes when the scorecard is generated', () => {
      generate();

      expect(matchesService['clearPreview']).toHaveBeenCalled();
      const input = matchesService['previewRounds'].mock.calls[0][0] as MatchPreviewInput;
      expect(input.home_team_id).toBe(1);
      expect(input.away_team_id).toBe(2);
      expect(input.rounds.map((r) => r.golfer_ids)).toEqual([[11], [12], [21], [22]]);
      expect(input.rounds[0]).not.toHaveProperty('golfer_playing_handicap');
      expect(input.rounds[0].holes).toEqual([
        { hole_id: 101, gross_score: 0 },
        { hole_id: 102, gross_score: 0 },
        { hole_id: 103, gross_score: 0 },
      ]);
      // Nothing computed on the client before the preview arrives
      expect(component.team1Golfer1Round?.golfer_playing_handicap).toBeUndefined();
      expect(component.team1Golfer1Round?.holes.every((h) => h.max_gross_score === undefined)).toBe(
        true,
      );
      expect(component.team1Golfer1Round?.holes.map((h) => h.handicap_strokes)).toEqual([0, 0, 0]);
    });

    it("shows the preview's handicaps, strokes and team results", () => {
      generate();
      preview.respond(previewOf());
      fixture.detectChanges();

      expect(component.team1Golfer1Round?.golfer_playing_handicap).toBe(3);
      expect(component.team1Golfer1Round?.holes.map((h) => h.handicap_strokes)).toEqual([1, 1, 0]);
      // The score limits come from the preview too
      expect(component.team1Golfer1Round?.holes.map((h) => h.max_gross_score)).toEqual([8, 8, 8]);
      const team = component.getTeamRound(1);
      expect(team.holes.map((h) => h.handicap_strokes)).toEqual([1, 0, 0]);
      expect(team.holes.map((h) => h.gross_score)).toEqual([9, 9, 9]);
      // Golfer 11 plays to 3, everyone else to 0
      expect(component.getTeamRoundSubtitle(1)).toBe('Hcp Strokes: 3');
      expect(component.getTeamRoundSubtitle(2)).toBe('Hcp Strokes: --');
    });

    it('keeps a round unchanged when a new preview gives the same handicap', () => {
      generate();
      preview.respond(previewOf());
      fixture.detectChanges();
      const round = component.team1Golfer1Round;

      preview.respond(previewOf());
      fixture.detectChanges();

      expect(component.team1Golfer1Round).toBe(round); // not redrawn while typing
    });

    it('ignores a preview of another scorecard', () => {
      generate();
      preview.respond(previewOf([31, 32, 41, 42]));
      fixture.detectChanges();

      expect(component.team1Golfer1Round?.golfer_playing_handicap).toBeUndefined();
      expect(component.getTeamRound(1).holes.map((h) => h.handicap_strokes)).toEqual([0, 0, 0]);
    });

    it('asks for a new preview once score entry pauses', () => {
      vi.useFakeTimers();
      generate();
      matchesService['previewRounds'].mockClear();

      component.team1Golfer1Round!.holes[0].gross_score = 5;
      component.onScoresChanged();
      component.onScoresChanged();
      expect(matchesService['previewRounds']).not.toHaveBeenCalled();
      vi.advanceTimersByTime(FlightMatchCreateComponent.PREVIEW_DELAY_MS);

      expect(matchesService['previewRounds']).toHaveBeenCalledTimes(1);
      const input = matchesService['previewRounds'].mock.calls[0][0] as MatchPreviewInput;
      expect(input.rounds[0].holes[0]).toEqual({ hole_id: 101, gross_score: 5 });
    });

    it('posts gross scores only: the server computes handicaps and points', () => {
      generate();
      component.selectedFlight = { ...flightData, id: 3 } as FlightData;
      component.selectedFlightInfo = flightInfo; // reloaded after posting
      component.selectedMatch = { match_id: 9, home_team_id: 1, away_team_id: 2 } as never;
      component.selectedWeek = 2;
      for (const round of component.getRounds()) {
        for (const hole of round.holes) hole.gross_score = 4;
      }

      component.postMatchRounds();

      const input = matchesService['postMatchRounds'].mock.calls[0][0];
      expect(input).not.toHaveProperty('home_score');
      expect(input).not.toHaveProperty('away_score');
      expect(input.rounds).toHaveLength(4);
      expect(input.rounds[2]).toEqual({
        team_id: 2,
        course_id: 11,
        track_id: 1,
        tee_id: 7,
        golfer_ids: [21],
        holes: [
          { hole_id: 101, gross_score: 4 },
          { hole_id: 102, gross_score: 4 },
          { hole_id: 103, gross_score: 4 },
        ],
      });
    });
  });
});

describe('FlightMatchCreateComponent score entry (#410)', () => {
  let fixture: ComponentFixture<FlightMatchCreateComponent>;
  let component: FlightMatchCreateComponent;
  let preview: FakeRequestState<MatchPreview>;
  let previewRounds: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.fn>;

  const holes = [1, 2].map((number) => ({
    id: number,
    number,
    par: 4,
    yardage: 400,
    stroke_index: number,
  }));
  const tee = { id: 7, name: 'White', gender: "Men's", rating: 35, slope: 120, holes } as Tee;
  const home = { id: 1, name: 'Home', golfers: [] } as unknown as TeamData;
  const away = { id: 2, name: 'Away', golfers: [] } as unknown as TeamData;
  const golfer = (golfer_id: number, team: TeamData) =>
    ({ golfer_id, golfer_name: `Golfer ${golfer_id}`, team_id: team.id }) as TeamGolferData;

  beforeEach(() => {
    stubResizeObserver();
    preview = fakeRequestState({ loading: false });
    previewRounds = vi.fn(() => preview.start({ keepValue: true }));
    const answered = () => {
      const fake = fakeRequestState({ loading: false });
      fake.respond([]);
      return fake.state;
    };
    const idle = () => fakeRequestState({ loading: false }).state;
    TestBed.configureTestingModule({
      imports: [FlightMatchCreateComponent],
      providers: [
        {
          provide: FlightsService,
          useValue: {
            list: answered(),
            data: idle(),
            substitutes: idle(),
            getList: vi.fn(),
            getData: vi.fn(),
            getSubstitutes: vi.fn(),
          },
        },
        {
          provide: CoursesService,
          useValue: {
            courses: answered(),
            course: idle(),
            getCourses: vi.fn(),
            getCourse: vi.fn(),
          },
        },
        {
          provide: MatchesService,
          useValue: { preview: preview.state, previewRounds, clearPreview: vi.fn() },
        },
        {
          provide: SeasonsService,
          useValue: fakeSeasonsService([{ year: 2027, is_active: true }]),
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) }, queryParams: of({}) },
        },
      ],
    });
    fixture = TestBed.createComponent(FlightMatchCreateComponent);
    component = fixture.componentInstance;
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as never;
    fixture.detectChanges();
  });

  /** Redraws the page after the choices change, and once the card has been drawn. */
  const update = async () => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
  };

  const choose = () => {
    component.selectedMatch = { match_id: 5, home_team_id: 1, away_team_id: 2 } as MatchSummary;
    component.selectedCourse = { id: 11, name: 'Diamond Ridge', tracks: [] } as unknown as Course;
    component.selectedTrack = { id: 1, name: 'Front', tees: [tee] } as unknown as Track;
    component.selectedTeam1 = home;
    component.selectedTeam1Golfer1 = golfer(11, home);
    component.selectedTeam1Golfer2 = golfer(12, home);
    component.selectedTeam2 = away;
    component.selectedTeam2Golfer1 = golfer(21, away);
    component.selectedTeam2Golfer2 = golfer(22, away);
    component.selectedTeam1Golfer1Tee = tee;
    component.selectedTeam1Golfer2Tee = tee;
    component.selectedTeam2Golfer1Tee = tee;
    component.selectedTeam2Golfer2Tee = tee;
  };

  it('opens the golfers dialog and the Scores tab when a match is picked', () => {
    component.selectedFlight = { teams: [home, away] } as unknown as FlightData;
    component.pickMatch({ match_id: 5, home_team_id: 1, away_team_id: 2 } as MatchSummary);
    expect(component.selectedTeam1).toBe(home);
    expect(component.showGolfers).toBe(true);
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { tab: 'scores' } }),
    );
  });

  it('draws the card once everything is chosen, and keeps scores when a golfer changes', async () => {
    choose();
    await update();
    expect(component.cardReady).toBe(true);
    expect(previewRounds).toHaveBeenCalledTimes(1);

    component.team1Golfer1Round!.holes[0].gross_score = 5;
    component.team2Golfer1Round!.holes[0].gross_score = 6;
    component.selectedTeam2Golfer1 = golfer(23, away);
    await update();
    expect(previewRounds).toHaveBeenCalledTimes(2);
    expect(component.team1Golfer1Round!.holes[0].gross_score).toBe(5); // kept
    expect(component.team2Golfer1Round!.holes[0].gross_score).toBe(0); // a new golfer
  });

  it("shows the server's running score, and the final points once every hole is in", async () => {
    choose();
    await update();
    preview.respond({
      match_id: 5,
      rounds: [],
      hole_results: [],
      is_valid: false,
      home_score: null,
      away_score: null,
      winner: null,
      winner_team_id: null,
      progress: {
        holes_complete: [1],
        home_hole_points: 1,
        away_hole_points: 0,
        home_net_total: 7,
        away_net_total: 9,
      },
    });
    expect(component.scoreSoFar).toBe('1 – 0');
    expect(component.thru).toBe('Thru 1');
    expect(component.netLead).toBe('Home lead net total by 2, worth 2 points if it holds');
    expect(component.netTotalPoints(1)).toBeNull();

    preview.respond({
      ...preview.state.value()!,
      is_valid: true,
      home_score: 3.5,
      away_score: 0.5,
      progress: {
        ...preview.state.value()!.progress!,
        holes_complete: [1, 2],
        home_hole_points: 1.5,
        away_hole_points: 0.5,
      },
    });
    expect(component.isFinal).toBe(true);
    expect(component.scoreSoFar).toBe('3.5 – 0.5');
    expect(component.thru).toBe('Final');
    expect(component.netTotalPoints(1)).toBe(2);
    expect(component.netTotalPoints(2)).toBe(0);
  });

  it('keeps entered scores on this device, and puts them back when the match is picked again', async () => {
    localStorage.clear();
    choose();
    await update();
    component.setScore(component.team1Golfer1Round!.holes[0], 5);
    expect(TestBed.inject(ScoreDraftsService).load('flight-match:5')).not.toBeNull();

    // Later, on the same device (the tab was closed): the match is picked again
    const again = TestBed.createComponent(FlightMatchCreateComponent);
    const page = again.componentInstance;
    again.detectChanges();
    page.selectedWeekMatches = [];
    page.selectedCourse = component.selectedCourse;
    page.selectedTrack = component.selectedTrack;
    page.selectedFlight = {
      teams: [
        { ...home, golfers: [golfer(11, home), golfer(12, home)] },
        { ...away, golfers: [golfer(21, away), golfer(22, away)] },
      ],
    } as unknown as FlightData;
    page.pickMatch({ match_id: 5, home_team_id: 1, away_team_id: 2 } as MatchSummary);
    expect(page.showGolfers).toBe(false); // all four golfers and tees came back
    again.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    again.detectChanges();
    await Promise.resolve();
    again.detectChanges();
    expect(page.team1Golfer1Round!.holes[0].gross_score).toBe(5);
    expect(page.restoredDraft?.count).toBe(1);
    expect(page.currentHole).toBe(0); // hole 1 still needs the other golfers' scores
    expect(again.nativeElement.textContent).toContain('Restored 1 score saved on this device');

    page.discardDraft();
    expect(page.team1Golfer1Round!.holes[0].gross_score).toBe(0);
    expect(TestBed.inject(ScoreDraftsService).load('flight-match:5')).toBeNull();
  });
});
