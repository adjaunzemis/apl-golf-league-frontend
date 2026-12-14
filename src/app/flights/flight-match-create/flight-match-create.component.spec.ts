import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { FlightMatchCreateComponent } from './flight-match-create.component';
import { FlightsService } from '../flights.service';
import { CoursesService } from '../../courses/courses.service';
import { MatchesService } from '../../matches/matches.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { FlightData, FlightGolfer, FlightInfo } from '../../shared/flight.model';
import { Course } from '../../shared/course.model';
import { RoundData } from '../../shared/round.model';
import {
  FakeRequestState,
  fakeRequestState,
  fakeSeasonsService,
} from 'src/app/testing/component-testing';
import matchResults from 'src/app/testing/scoring-fixtures/match_results.json';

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
    flights = fakeRequestState({ loading: false });
    flightDataState = fakeRequestState({ loading: false });
    substitutes = fakeRequestState({ loading: false });
    courses = fakeRequestState();
    courseDetails = fakeRequestState({ loading: false });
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
        { provide: MatchesService, useValue: { postMatchRounds: vi.fn() } },
        {
          provide: SeasonsService,
          useValue: fakeSeasonsService([{ year: 2027, is_active: true }]),
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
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
    expect(el.textContent).toContain('Match Scorecard');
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

  it('keeps the form visible, with skeleton team rows, while a chosen flight loads', () => {
    courses.respond([homeCourse]);
    flights.respond([flightInfo]);
    chooseFlight();

    expect(flightsService['getData']).toHaveBeenCalledWith(3);
    expect(component.loadingFlight()).toBe(true);
    expect(el.textContent).toContain('Match Scorecard');
    expect(el.querySelector('[aria-label="Loading team 1"]')).not.toBeNull();

    flightDataState.respond(flightData);
    fixture.detectChanges();

    expect(component.loadingFlight()).toBe(false);
    expect(el.querySelector('[aria-label="Loading team 1"]')).toBeNull();
    expect(el.textContent).toContain('Team 1');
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
        holes: scores.map((gross_score) => ({ gross_score, par: 4, handicap_strokes: 0 })),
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
  /**
   * The form's match points against the backend's golden fixtures (backend #431, D1): proof that
   * the server-computed points agree before computeTeam1Score/computeTeam2Score are deleted (#359).
   */
  describe('match points match the backend golden fixtures', () => {
    type FixtureRound = (typeof matchResults)[number]['request']['home_team_rounds'][number];
    const round = (teamId: number, fixture: FixtureRound) =>
      ({
        team_id: teamId,
        golfer_playing_handicap: fixture.course_handicap,
        holes: fixture.holes.map((hole) => ({ ...hole, handicap_strokes: 0 })),
      }) as unknown as RoundData;

    it.each(matchResults)('$name', (c) => {
      component.selectedCourse = homeCourse;
      component.selectedTrack = { id: 1, name: 'Front' } as never;
      const [home1, home2] = c.request.home_team_rounds;
      const [away1, away2] = c.request.away_team_rounds;
      component.team1Golfer1Round = round(1, home1);
      component.team1Golfer2Round = round(1, home2);
      component.team2Golfer1Round = round(2, away1);
      component.team2Golfer2Round = round(2, away2);

      expect([component.computeTeam1Score(), component.computeTeam2Score()]).toEqual([
        c.home_team_score,
        c.away_team_score,
      ]);
      const home = component.getTeamRound(1).holes.map((h) => h.handicap_strokes);
      const away = component.getTeamRound(2).holes.map((h) => h.handicap_strokes);
      expect(home).toEqual(c.hole_results.map((h) => h.home_team_handicap_strokes));
      expect(away).toEqual(c.hole_results.map((h) => h.away_team_handicap_strokes));
    });
  });
});
