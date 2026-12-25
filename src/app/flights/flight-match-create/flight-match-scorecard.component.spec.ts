import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { FlightMatchScorecardComponent } from './flight-match-scorecard.component';
import { FlightsService } from '../flights.service';
import { CoursesService } from '../../courses/courses.service';
import { MatchesService } from '../../matches/matches.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { Course } from '../../shared/course.model';
import { MatchPreview } from '../../shared/match.model';
import { TeamData } from '../../shared/team.model';
import { TeamGolferData } from '../../shared/golfer.model';
import { Tee } from '../../shared/tee.model';
import { Track } from '../../shared/track.model';
import {
  fakeRequestState,
  fakeSeasonsService,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

describe('FlightMatchScorecardComponent', () => {
  let fixture: ComponentFixture<FlightMatchScorecardComponent>;
  let component: FlightMatchScorecardComponent;
  let el: HTMLElement;
  let previewRounds: ReturnType<typeof vi.fn>;

  const holes = [1, 2, 3].map((number) => ({
    id: 100 + number,
    number,
    par: 4,
    yardage: 400,
    stroke_index: number,
  }));
  const white = { id: 7, name: 'White', gender: "Men's", rating: 35, slope: 120, holes } as Tee;
  const red = { ...white, id: 8, name: 'Red' } as Tee;
  const course = { id: 11, name: 'Diamond Ridge', year: 2027, tracks: [] } as unknown as Course;
  const home = { id: 1, name: 'Home', golfers: [] } as unknown as TeamData;
  const away = { id: 2, name: 'Away', golfers: [] } as unknown as TeamData;
  const golfer = (golfer_id: number, team: TeamData) =>
    ({ golfer_id, golfer_name: `Golfer ${golfer_id}`, team_id: team.id }) as TeamGolferData;

  beforeEach(() => {
    stubResizeObserver();
    const preview = fakeRequestState<MatchPreview>({ loading: false });
    previewRounds = vi.fn(() => preview.start({ keepValue: true }));
    /** A request that has answered: the card waits for the flight and course lists. */
    const answered = () => {
      const fake = fakeRequestState({ loading: false });
      fake.respond([]);
      return fake.state;
    };
    const idle = () => fakeRequestState({ loading: false }).state;
    TestBed.configureTestingModule({
      imports: [FlightMatchScorecardComponent],
      providers: [
        provideRouter([]),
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
          useValue: {
            preview: preview.state,
            previewRounds,
            clearPreview: vi.fn(),
            postMatchRounds: vi.fn(() => of({})),
          },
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
    fixture = TestBed.createComponent(FlightMatchScorecardComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  /** Redraws the page after the choices change, and once the card has been drawn. */
  const update = async () => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
  };
  const printButton = () =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Print scorecard'),
    )!;

  /** Every choice but the last golfer's tees. */
  const chooseAllButOneTee = () => {
    component.selectedCourse = course;
    component.selectedTrack = { id: 1, name: 'Front', tees: [white, red] } as unknown as Track;
    component.selectedTeam1 = home;
    component.selectedTeam1Golfer1 = golfer(11, home);
    component.selectedTeam1Golfer2 = golfer(12, home);
    component.selectedTeam2 = away;
    component.selectedTeam2Golfer1 = golfer(21, away);
    component.selectedTeam2Golfer2 = golfer(22, away);
    component.selectedTeam1Golfer1Tee = white;
    component.selectedTeam1Golfer2Tee = white;
    component.selectedTeam2Golfer1Tee = white;
  };

  it('asks for the match, with Print disabled, until everything is chosen', async () => {
    chooseAllButOneTee();
    await update();
    expect(el.textContent).toContain('the card fills in here');
    expect(printButton().disabled).toBe(true);
    expect(previewRounds).not.toHaveBeenCalled();
  });

  it('draws the card as soon as the last choice is made, without a Generate button', async () => {
    chooseAllButOneTee();
    component.selectedTeam2Golfer2Tee = white;
    await update();

    expect(component.cardReady).toBe(true);
    expect(previewRounds).toHaveBeenCalledTimes(1);
    expect(el.textContent).toContain('Updates as you choose');
    expect(el.querySelectorAll('app-scorecard-score-line').length).toBeGreaterThan(0);
    expect(printButton().disabled).toBe(false);
    expect(el.textContent).not.toContain('Generate');

    // Nothing changed: no new preview
    await update();
    expect(previewRounds).toHaveBeenCalledTimes(1);
  });

  it('redraws for a new tee, and clears the card when a choice goes missing', async () => {
    chooseAllButOneTee();
    component.selectedTeam2Golfer2Tee = white;
    await update();

    component.selectedTeam2Golfer2Tee = red;
    await update();
    expect(previewRounds).toHaveBeenCalledTimes(2);
    expect(component.team2Golfer2Round?.tee_id).toBe(8);

    component.selectedTeam2Golfer2 = null;
    await update();
    expect(component.cardReady).toBe(false);
    expect(printButton().disabled).toBe(true);
  });
});
