import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';

import { TournamentCreateComponent } from './tournament-create.component';
import { TournamentsService } from '../tournaments.service';
import { CoursesService } from '../../courses/courses.service';
import { NotificationService } from '../../notifications/notification.service';
import { Course } from '../../shared/course.model';
import { TournamentData } from '../../shared/tournament.model';
import {
  FakeRequestState,
  apiError,
  fakeRequestState,
  mockNotificationService,
} from 'src/app/testing/component-testing';

describe('TournamentCreateComponent', () => {
  let fixture: ComponentFixture<TournamentCreateComponent>;
  let component: TournamentCreateComponent;
  let tournamentsService: {
    getTournament: ReturnType<typeof vi.fn>;
    tournament: FakeRequestState<TournamentData>['state'];
    createTournament: ReturnType<typeof vi.fn>;
    updateTournament: ReturnType<typeof vi.fn>;
  };
  let tournamentData: FakeRequestState<TournamentData>;
  let courseDetails: FakeRequestState<Course>;
  let router: { navigate: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  const course = {
    id: 7,
    name: 'Oak Hill',
    tracks: [
      {
        id: 70,
        name: 'Front',
        tees: [{ id: 701, name: 'Blue', color: 'Blue', gender: "Men's", holes: [] }],
      },
    ],
  } as unknown as Course;

  const setup = async (routeId: string | null) => {
    tournamentData = fakeRequestState({ loading: false });
    courseDetails = fakeRequestState();
    tournamentsService = {
      getTournament: vi.fn(() => tournamentData.start()),
      tournament: tournamentData.state,
      createTournament: vi.fn(() => of({ id: 12 })),
      updateTournament: vi.fn(() => of({ id: 12 })),
    };
    router = { navigate: vi.fn() };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [TournamentCreateComponent],
      providers: [
        { provide: TournamentsService, useValue: tournamentsService },
        {
          provide: CoursesService,
          useValue: {
            getCourses: vi.fn(),
            getCourse: vi.fn(() => courseDetails.start()),
            courses: fakeRequestState<Course[]>().state,
            course: courseDetails.state,
          },
        },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(routeId ? { id: routeId } : {}) } },
        },
      ],
    });
    fixture = TestBed.createComponent(TournamentCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const fillValidForm = () => {
    component.tournamentForm.patchValue({
      name: 'Spring Scramble',
      course_id: 7,
      secretary: 'Sam',
      secretary_email: 'sam@example.com',
      signup_start_date: new Date('2027-03-01T12:00:00Z'),
      signup_stop_date: new Date('2027-04-01T12:00:00Z'),
      date: new Date('2027-04-15T12:00:00Z'),
      members_entry_fee: 40,
      non_members_entry_fee: 60,
      scramble: true,
    });
    courseDetails.respond(course);
    const division = component.divisions.at(0);
    division.patchValue({ name: 'Open', gender: "Men's" });
    division.patchValue({ primary_tee_id: 701, secondary_tee_id: 701 });
  };

  describe('create mode', () => {
    beforeEach(() => setup(null));

    it('starts invalid with free entry and no best ball', () => {
      expect(component.tournamentForm.valid).toBe(false);
      expect(component.tournamentForm.value.members_entry_fee).toBe(0);
      expect(component.tournamentForm.value.bestball).toBe(0);
    });

    it.each([
      ['members_entry_fee', -1],
      ['non_members_entry_fee', -0.01],
      ['bestball', -1],
      ['bestball', 5],
      ['date', null],
      ['secretary_email', 'sam'],
    ])('rejects %s = %j', (field, value) => {
      fillValidForm();
      component.tournamentForm.get(field)!.setValue(value);
      expect(component.tournamentForm.get(field)!.invalid).toBe(true);
    });

    it.each([0, 4])('accepts a best-ball count of %i', (bestball) => {
      fillValidForm();
      component.tournamentForm.patchValue({ bestball });
      expect(component.tournamentForm.valid).toBe(true);
    });

    it('warns and does not submit an invalid form', () => {
      component.onSubmit();
      expect(notifications.showWarning).toHaveBeenCalled();
      expect(tournamentsService.createTournament).not.toHaveBeenCalled();
    });

    describe('date order', () => {
      it('blocks saving when sign-up starts after it stops, and says why', () => {
        fillValidForm();
        component.tournamentForm.patchValue({
          signup_start_date: new Date('2027-04-02T12:00:00Z'),
        });
        expect(component.tournamentForm.hasError('signupWindowOrder')).toBe(true);

        component.onSubmit();
        fixture.detectChanges();

        expect(notifications.showWarning).toHaveBeenCalledWith(
          'Invalid Form',
          'Signup start date must be on or before the signup stop date.',
        );
        expect(tournamentsService.createTournament).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain(
          'Signup stop date must be on or after the signup start date',
        );
      });

      it('warns, but still saves, when sign-up stays open after the tournament date', () => {
        fillValidForm();
        component.tournamentForm.patchValue({
          year: 2027,
          signup_stop_date: new Date('2027-04-20T12:00:00Z'),
        });
        fixture.detectChanges();

        expect(component.dateWarnings()).toEqual(['Sign-up stays open after play starts.']);
        expect(fixture.nativeElement.textContent).toContain(
          'Sign-up stays open after play starts.',
        );

        component.onSubmit();
        expect(tournamentsService.createTournament).toHaveBeenCalled();
      });
    });

    it('creates the tournament with its format flags and opens it', () => {
      fillValidForm();
      component.onSubmit();
      expect(tournamentsService.createTournament).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Spring Scramble',
          members_entry_fee: 40,
          non_members_entry_fee: 60,
          scramble: true,
          bestball: 0,
          divisions: [expect.objectContaining({ name: 'Open', primary_tee_id: 701 })],
        }),
      );
      expect(router.navigate).toHaveBeenCalledWith(['/tournament'], { queryParams: { id: 12 } });
    });

    it('stays on the form when creation fails, leaving the error to the interceptor', () => {
      tournamentsService.createTournament.mockReturnValue(throwError(() => apiError('Bad date')));
      fillValidForm();
      component.onSubmit();
      expect(notifications.showError).not.toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });
  });

  describe('edit mode', () => {
    beforeEach(() => setup('12'));

    it('loads the tournament and updates it with its id', () => {
      expect(tournamentsService.getTournament).toHaveBeenCalledWith(12);
      tournamentData.respond({
        id: 12,
        name: 'Spring Scramble',
        year: 2026,
        course_id: 7,
        secretary: 'Sam',
        secretary_email: 'sam@example.com',
        signup_start_date: '2026-03-01T12:00:00Z',
        signup_stop_date: '2026-04-01T12:00:00Z',
        date: '2026-04-15T12:00:00Z',
        members_entry_fee: 40,
        non_members_entry_fee: 60,
        bestball: 2,
        shotgun: true,
        strokeplay: false,
        scramble: false,
        shamble: false,
        individual: false,
        ryder_cup: false,
        chachacha: false,
        divisions: [
          { id: 3, name: 'Open', gender: "Men's", primary_tee_id: 701, secondary_tee_id: 701 },
        ],
      } as unknown as TournamentData);
      fixture.detectChanges(); // the form fills in from an effect

      expect(component.isLoading()).toBe(false);
      expect(component.tournamentForm.value.bestball).toBe(2);
      component.onSubmit();
      expect(tournamentsService.updateTournament).toHaveBeenCalledWith(
        expect.objectContaining({ id: 12, bestball: 2, shotgun: true }),
      );
    });

    it("shows an error with Retry when the tournament can't load", () => {
      expect(component.isLoading()).toBe(true);
      tournamentData.fail();
      fixture.detectChanges();
      expect(component.isLoading()).toBe(false);
      const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')!;
      expect(alert.textContent).toContain("Couldn't load this tournament");
      (alert.querySelector('button') as HTMLButtonElement).click();
      expect(tournamentData.state.retry).toHaveBeenCalled();
    });
  });
});
