import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

import { TournamentScorecardCreateComponent } from './tournament-scorecard-create.component';
import { TournamentsService } from '../tournaments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { CoursesService } from '../../courses/courses.service';
import { TournamentData, TournamentInfo } from '../../shared/tournament.model';
import { Course } from '../../shared/course.model';
import { FakeRequestState, fakeRequestState } from 'src/app/testing/component-testing';

describe('TournamentScorecardCreateComponent loading states', () => {
  let fixture: ComponentFixture<TournamentScorecardCreateComponent>;
  let component: TournamentScorecardCreateComponent;
  let el: HTMLElement;

  let tournaments: FakeRequestState<TournamentInfo[]>;
  let tournament: FakeRequestState<TournamentData>;
  let courseDetails: FakeRequestState<Course>;
  let tournamentsService: Record<string, ReturnType<typeof vi.fn>>;
  let coursesService: Record<string, unknown>;

  const season = { year: 2027, is_active: true };
  const scramble = { id: 8, name: 'Spring Scramble' } as TournamentInfo;
  const scrambleData = {
    id: 8,
    name: 'Spring Scramble',
    course_id: 21,
    scramble: true,
    teams: [],
    divisions: [],
  } as unknown as TournamentData;
  const course = { id: 21, name: 'Diamond Ridge', tracks: [] } as unknown as Course;

  beforeEach(() => {
    tournaments = fakeRequestState();
    tournament = fakeRequestState({ loading: false });
    courseDetails = fakeRequestState({ loading: false });
    tournamentsService = {
      getList: vi.fn(() => tournaments.start()),
      getTournament: vi.fn(() => tournament.start()),
      postRounds: vi.fn(),
    };
    coursesService = {
      course: courseDetails.state,
      getCourse: vi.fn(() => courseDetails.start()),
    };

    TestBed.configureTestingModule({
      imports: [TournamentScorecardCreateComponent],
      providers: [
        {
          provide: TournamentsService,
          useValue: {
            ...tournamentsService,
            list: tournaments.state,
            tournament: tournament.state,
          },
        },
        { provide: CoursesService, useValue: coursesService },
        {
          provide: SeasonsService,
          useValue: { getSeasons: () => of([season]), getActiveSeason: () => of(season) },
        },
        { provide: MessageService, useValue: { add: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(TournamentScorecardCreateComponent);
    component = fixture.componentInstance;
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const chooseTournament = () => {
    component.onTournamentChange({ value: scramble } as never);
    fixture.detectChanges();
  };

  it('shows the form, not a page spinner, while the tournament list loads', () => {
    expect(tournamentsService['getList']).toHaveBeenCalledWith(2027);
    expect(component.loadingTournaments()).toBe(true);
    expect(el.textContent).toContain('Post Tournament Scores');
    expect(el.querySelector('p-progress-spinner')).toBeNull();

    tournaments.respond([scramble]);
    expect(component.loadingTournaments()).toBe(false);
  });

  it('keeps the form visible, with a skeleton team picker, while a chosen tournament loads', () => {
    tournaments.respond([scramble]);
    chooseTournament();

    expect(tournamentsService['getTournament']).toHaveBeenCalledWith(8);
    expect(el.textContent).toContain('Post Tournament Scores');
    expect(el.querySelector('[aria-label="Loading teams"]')).not.toBeNull();

    tournament.respond(scrambleData);
    fixture.detectChanges();

    expect(component.loadingTournament()).toBe(false);
    expect(el.querySelector('[aria-label="Loading teams"]')).toBeNull();
    expect(el.textContent).toContain('Team');
  });

  it('waits for the course before the scorecard can be posted', () => {
    tournaments.respond([scramble]);
    chooseTournament();
    tournament.respond(scrambleData);
    fixture.detectChanges(); // the tournament is applied from an effect

    // The tournament's data arriving must not end the course's loading state
    expect(coursesService['getCourse']).toHaveBeenCalledWith(21);
    expect(component.loadingCourse()).toBe(true);
    expect(component.loadingAny()).toBe(true);

    courseDetails.respond(course);
    expect(component.loadingCourse()).toBe(false);
    expect(component.loadingAny()).toBe(false);
  });

  it("forgets the previous tournament's course when another tournament is chosen", () => {
    tournaments.respond([scramble]);
    chooseTournament();
    tournament.respond(scrambleData);
    fixture.detectChanges(); // the tournament is applied from an effect
    courseDetails.respond(course);
    fixture.detectChanges();
    expect(component.course).toBe(course);

    chooseTournament();
    expect(component.course).toBeNull();
  });

  it("shows an error with Retry when the tournament's course can't load", () => {
    tournaments.respond([scramble]);
    chooseTournament();
    tournament.respond(scrambleData);
    fixture.detectChanges(); // the tournament is applied from an effect
    courseDetails.fail();
    fixture.detectChanges();

    const alert = el.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain("Couldn't load this tournament's course");
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(courseDetails.state.retry).toHaveBeenCalled();
  });
});
