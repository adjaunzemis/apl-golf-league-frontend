import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AnyGolferScorecardComponent } from './any-golfer-scorecard.component';
import { CoursesService } from '../../courses/courses.service';
import { GolfersService } from '../../golfers/golfers.service';
import { ScorecardsService } from '../scorecards.service';
import { Course } from '../../shared/course.model';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import {
  ScorecardPreview,
  ScorecardPreviewGolfer,
  ScorecardPreviewInput,
} from '../../shared/handicap.model';
import { Tee } from '../../shared/tee.model';
import { Track } from '../../shared/track.model';
import {
  FakeRequestState,
  fakeRequestState,
  stubResizeObserver,
} from 'src/app/testing/component-testing';

/**
 * A printed card of any golfers (#409): every handicap and stroke is the server's
 * (`POST handicaps/scorecard-preview`); the page only asks and draws.
 */
describe('AnyGolferScorecardComponent', () => {
  let fixture: ComponentFixture<AnyGolferScorecardComponent>;
  let component: AnyGolferScorecardComponent;
  let el: HTMLElement;
  let preview: FakeRequestState<ScorecardPreview>;
  let course: FakeRequestState<Course>;
  let golfers: FakeRequestState<Golfer[]>;
  let previewScorecard: ReturnType<typeof vi.fn>;
  let clearPreview: ReturnType<typeof vi.fn>;
  let getCourse: ReturnType<typeof vi.fn>;

  const holes = [1, 2, 3].map((number) => ({
    id: 100 + number,
    number,
    par: 4,
    yardage: 400,
    stroke_index: number,
  }));
  const white = { id: 7, track_id: 1, name: 'White', gender: "Men's", holes } as Tee;
  const red = { ...white, id: 8, name: 'Red', gender: "Ladies'" } as Tee;
  const front = { id: 1, course_id: 11, name: 'Front', tees: [white, red] } as Track;
  const backWhite = { ...white, id: 9, track_id: 2 } as Tee;
  const back = { id: 2, course_id: 11, name: 'Back', tees: [backWhite] } as Track;
  const ridge = { id: 11, name: 'Diamond Ridge', year: 2026, tracks: [back, front] } as Course;
  const golfer = (id: number, name: string): Golfer => ({
    id,
    name,
    affiliation: GolferAffiliation.APL_EMPLOYEE,
  });
  const league = [
    golfer(1, 'Alex Carter'),
    golfer(2, 'Blair Nguyen'),
    golfer(3, 'Casey Morgan'),
    golfer(4, 'Dana Patel'),
  ];

  beforeEach(() => {
    stubResizeObserver();
    preview = fakeRequestState({ loading: false });
    course = fakeRequestState({ loading: false });
    golfers = fakeRequestState();
    previewScorecard = vi.fn(() => preview.start({ keepValue: true }));
    clearPreview = vi.fn();
    getCourse = vi.fn(() => course.start());
    const courses = fakeRequestState<Course[]>();
    courses.respond([ridge]);
    TestBed.configureTestingModule({
      imports: [AnyGolferScorecardComponent],
      providers: [
        provideRouter([]),
        {
          provide: CoursesService,
          useValue: {
            courses: courses.state,
            course: course.state,
            getCourses: vi.fn(),
            getCourse,
          },
        },
        {
          provide: GolfersService,
          useValue: { allGolfers: golfers.state, getAllGolfers: vi.fn() },
        },
        {
          provide: ScorecardsService,
          useValue: { preview: preview.state, previewScorecard, clearPreview },
        },
      ],
    });
    fixture = TestBed.createComponent(AnyGolferScorecardComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
    golfers.respond(league);
  });

  /** The course, on its front nine, and `count` golfers in the rows. */
  function pick(count: number): void {
    component.selectCourse(ridge);
    course.respond(ridge);
    for (let i = 0; i < count; i++) {
      if (i > 0) component.addGolfer();
      component.selectGolfer(component.rows()[i], league[i]);
    }
    fixture.detectChanges();
  }

  const lastInput = (): ScorecardPreviewInput => previewScorecard.mock.lastCall![0];

  /** The server's answer to the last request, with each golfer's handicap `handicaps[i]`. */
  function answer(handicaps: (number | null)[], sideStrokes?: [number, number][]): void {
    const input = lastInput();
    preview.respond({
      date_played: '2026-06-15T14:00:00Z',
      track_id: front.id,
      golfers: input.golfers.map((entry, i): ScorecardPreviewGolfer => ({
        golfer_id: entry.golfer_id,
        golfer_name: league.find((g) => g.id === entry.golfer_id)!.name,
        handicap_index: handicaps[i] === null ? null : 10,
        playing_handicap: entry.playing_handicap ?? handicaps[i],
        calculated_playing_handicap: handicaps[i],
        tee_id: entry.tee_id,
        tee_name: entry.tee_id === red.id ? 'Red' : 'White',
        side: entry.side ?? null,
        holes: holes.map((hole) => ({
          hole_id: hole.id,
          number: hole.number,
          par: hole.par,
          stroke_index: hole.stroke_index,
          handicap_strokes: (entry.playing_handicap ?? handicaps[i] ?? 0) >= 5 ? 1 : 0,
          max_strokes: 9,
        })),
      })),
      side_holes: (sideStrokes ?? []).map(([a, b], i) => ({
        number: i + 1,
        side_a_strokes: a,
        side_b_strokes: b,
      })),
    });
    fixture.detectChanges();
  }

  it('asks for nothing until there is a nine and a golfer', () => {
    expect(previewScorecard).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Pick a course and up to four golfers');
    component.selectCourse(ridge);
    expect(getCourse).toHaveBeenCalledWith(ridge.id);
    course.respond(ridge);
    fixture.detectChanges();
    expect(previewScorecard).not.toHaveBeenCalled();
  });

  it('starts on the front nine, and asks for each golfer on the first tee', () => {
    pick(2);
    expect(component.track()).toBe(front);
    expect(lastInput().golfers).toEqual([
      { golfer_id: 1, tee_id: white.id, playing_handicap: null, side: null },
      { golfer_id: 2, tee_id: white.id, playing_handicap: null, side: null },
    ]);
    expect(el.querySelector('[aria-label="Loading scorecard"]')).not.toBeNull();
  });

  it('draws a line for each golfer from the preview', () => {
    pick(2);
    answer([9, 3]);
    expect(el.textContent).toContain('Updates as you choose');
    expect(el.textContent).toContain('Diamond Ridge, Front');
    expect(el.textContent).toContain('White | Hcp: 9');
    expect(el.textContent).toContain('White | Hcp: 3');
    expect(component.card()?.teams).toBeUndefined();
    expect(component.handicapShown(component.rows()[0])).toBe(9);
  });

  it("doesn't offer a golfer already on the card", () => {
    pick(2);
    const choices = component.golferChoices(component.rows()[1]).map((g) => g.id);
    expect(choices).toEqual([2, 3, 4]);
  });

  it('keeps each tee when the nine changes, by name and gender', () => {
    pick(1);
    component.selectTee(component.rows()[0], red);
    fixture.detectChanges();
    expect(lastInput().golfers[0].tee_id).toBe(red.id);
    component.selectTrack(back);
    fixture.detectChanges();
    // The back nine has no red tee: its first tee
    expect(lastInput().golfers[0].tee_id).toBe(backWhite.id);
  });

  it('sends a changed handicap, highlights it, and resets it to the calculated one', () => {
    pick(1);
    answer([9]);
    const row = () => component.rows()[0];
    component.setHandicap(row(), 4);
    fixture.detectChanges();
    expect(lastInput().golfers[0].playing_handicap).toBe(4);
    answer([9]);
    expect(component.changedFrom(row())).toBe(9);
    expect(el.textContent).toContain('Alex’s calculated handicap is 9.');
    expect(el.textContent).toContain('White | Hcp: 4');

    const reset = [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Reset');
    reset!.click();
    fixture.detectChanges();
    expect(lastInput().golfers[0].playing_handicap).toBeNull();
    expect(component.changedFrom(row())).toBeUndefined();
  });

  it('notes a handicap typed in for a golfer with no index', () => {
    pick(1);
    answer([null]);
    component.setHandicap(component.rows()[0], 6);
    fixture.detectChanges();
    answer([null]);
    expect(el.textContent).toContain("Alex’s handicap isn't calculated yet");
  });

  it('plays four golfers as two teams: the first two against the last two', () => {
    pick(3);
    expect(component.canPlayAsTeams()).toBe(false);
    component.twoTeams.set(true);
    fixture.detectChanges();
    expect(lastInput().golfers.every((g) => g.side === null)).toBe(true);

    component.addGolfer();
    component.selectGolfer(component.rows()[3], league[3]);
    fixture.detectChanges();
    expect(lastInput().golfers.map((g) => g.side)).toEqual(['A', 'A', 'B', 'B']);
    answer(
      [9, 3, 5, 2],
      [
        [1, 0],
        [1, 0],
        [0, 0],
      ],
    );
    const teams = component.card()!.teams!;
    expect(teams.map((t) => t.name)).toEqual(['Team 1', 'Team 2']);
    expect(teams[0].rounds.map((r) => r.golfer_name)).toEqual(['Alex Carter', 'Blair Nguyen']);
    expect(teams[0].line.holes.map((h) => h.handicap_strokes)).toEqual([1, 1, 0]);
    expect(el.textContent).toContain('Hcp Strokes: 2');
    expect(el.textContent).toContain('Hcp Strokes: --');

    // Removing a golfer leaves three: no teams
    component.removeGolfer(component.rows()[3]);
    fixture.detectChanges();
    expect(lastInput().golfers.every((g) => g.side === null)).toBe(true);
  });

  it('holds at most four golfers, and forgets the preview when the last is removed', () => {
    pick(4);
    component.addGolfer();
    expect(component.rows()).toHaveLength(4);
    for (const row of component.rows()) component.removeGolfer(row);
    fixture.detectChanges();
    expect(component.rows()).toHaveLength(1);
    expect(clearPreview).toHaveBeenCalled();
  });

  it('ignores a preview for another nine, as after changing the nine', () => {
    pick(1);
    answer([9]);
    component.selectTrack(back);
    fixture.detectChanges();
    expect(component.card()).toBeUndefined();
  });

  it('shows a message with Retry when the strokes fail to load', () => {
    pick(1);
    preview.fail();
    fixture.detectChanges();
    expect(el.textContent).toContain("Couldn't load handicap strokes for this scorecard");
  });

  it('switches to the flight match card', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const flightMatch = [...el.querySelectorAll<HTMLElement>('p-selectbutton p-togglebutton')].find(
      (button) => button.textContent?.trim() === 'Flight match',
    )!;
    flightMatch.click();
    expect(navigate).toHaveBeenCalledWith(['/flight-scorecard']);
  });
});
