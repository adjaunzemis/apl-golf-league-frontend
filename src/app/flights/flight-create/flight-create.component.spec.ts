import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';

import { FlightCreateComponent } from './flight-create.component';
import { FlightsService } from '../flights.service';
import { CoursesService } from '../../courses/courses.service';
import { NotificationService } from '../../notifications/notification.service';
import { Course } from '../../shared/course.model';
import { FlightData } from '../../shared/flight.model';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';

describe('FlightCreateComponent', () => {
  let fixture: ComponentFixture<FlightCreateComponent>;
  let component: FlightCreateComponent;
  let flightsService: {
    getData: ReturnType<typeof vi.fn>;
    getDataUpdateListener: () => Subject<FlightData>;
    createFlight: ReturnType<typeof vi.fn>;
    updateFlight: ReturnType<typeof vi.fn>;
  };
  let flightData$: Subject<FlightData>;
  let courses$: Subject<{ courses: Course[]; courseCount: number }>;
  let course$: Subject<Course>;
  let coursesService: Record<string, ReturnType<typeof vi.fn>>;
  let router: { navigate: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  const course: Course = {
    id: 7,
    name: 'Oak Hill',
    year: 2026,
    tracks: [
      {
        id: 70,
        name: 'Front',
        tees: [
          {
            id: 701,
            track_id: 70,
            name: 'Blue',
            color: 'Blue',
            gender: "Men's",
            rating: 35,
            slope: 120,
            holes: [],
          },
          {
            id: 702,
            track_id: 70,
            name: 'Red',
            color: 'Red',
            gender: "Ladies'",
            rating: 34,
            slope: 115,
            holes: [],
          },
        ],
      },
    ],
  } as unknown as Course;

  const setup = async (routeId: string | null) => {
    flightData$ = new Subject();
    courses$ = new Subject();
    course$ = new Subject();
    flightsService = {
      getData: vi.fn(),
      getDataUpdateListener: () => flightData$,
      createFlight: vi.fn(() => of({ id: 42 })),
      updateFlight: vi.fn(() => of({ id: 42 })),
    };
    coursesService = {
      getCourses: vi.fn(),
      getCoursesUpdateListener: vi.fn(() => courses$),
      getCourse: vi.fn(),
      getSelectedCourseUpdateListener: vi.fn(() => course$),
    };
    router = { navigate: vi.fn() };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [FlightCreateComponent],
      providers: [
        { provide: FlightsService, useValue: flightsService },
        { provide: CoursesService, useValue: coursesService },
        { provide: NotificationService, useValue: notifications },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(routeId ? { id: routeId } : {}) } },
        },
      ],
    });
    fixture = TestBed.createComponent(FlightCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const fillValidForm = () => {
    component.flightForm.patchValue({
      name: 'Monday Flight',
      course_id: 7,
      secretary: 'Sam',
      secretary_email: 'sam@example.com',
      signup_start_date: new Date('2027-03-01T12:00:00Z'),
      signup_stop_date: new Date('2027-04-01T12:00:00Z'),
      start_date: new Date('2027-04-15T12:00:00Z'),
    });
    course$.next(course);
    const division = component.divisions.at(0);
    division.patchValue({ name: 'Middle', gender: "Men's" });
    division.patchValue({ primary_tee_id: 701, secondary_tee_id: 701 });
  };

  describe('create mode', () => {
    beforeEach(() => setup(null));

    it('starts with one empty division and sensible defaults', () => {
      expect(component.isEditMode()).toBe(false);
      expect(component.divisions.length).toBe(1);
      expect(component.flightForm.value.weeks).toBe(18);
      expect(component.flightForm.value.year).toBe(new Date().getFullYear());
      expect(component.flightForm.valid).toBe(false);
    });

    it('loads courses sorted by name', () => {
      courses$.next({
        courses: [{ name: 'Zebra' }, { name: 'Alpha' }] as Course[],
        courseCount: 2,
      });
      expect(component.courses().map((c) => c.name)).toEqual(['Alpha', 'Zebra']);
    });

    it.each([
      ['name', ''],
      ['secretary_email', 'not-an-email'],
      ['year', 1999],
      ['weeks', 0],
      ['signup_start_date', null],
    ])('rejects %s = %j', (field, value) => {
      fillValidForm();
      component.flightForm.get(field)!.setValue(value);
      expect(component.flightForm.get(field)!.invalid).toBe(true);
    });

    it('requires a name and gender for each division', () => {
      fillValidForm();
      component.divisions.at(0).patchValue({ name: '' });
      expect(component.flightForm.valid).toBe(false);
    });

    it('keeps tee pickers disabled until a gender is chosen and tees are loaded', () => {
      const division = component.divisions.at(0);
      expect(division.get('primary_tee_id')!.disabled).toBe(true);

      division.patchValue({ gender: "Men's" });
      expect(division.get('primary_tee_id')!.disabled).toBe(true); // no course tees yet

      component.flightForm.patchValue({ course_id: 7 });
      course$.next(course);
      TestBed.tick();
      expect(division.get('primary_tee_id')!.enabled).toBe(true);
    });

    it('loads tees for the chosen course, labelled with their track and colour', () => {
      component.flightForm.patchValue({ course_id: 7 });
      expect(coursesService['getCourse']).toHaveBeenCalledWith(7);
      course$.next(course);
      expect(component.tees().map((t) => t.name)).toEqual([
        'Front - Blue (Blue)',
        'Front - Red (Red)',
      ]);
      expect(component.getFilteredTees("Ladies'").map((t) => t.id)).toEqual([702]);
    });

    it('clears the chosen tees when a division changes gender', () => {
      fillValidForm();
      const division = component.divisions.at(0);
      division.patchValue({ gender: "Ladies'" });
      expect(division.value.primary_tee_id).toBeNull();
    });

    it('adds and removes divisions', () => {
      component.addDivision();
      expect(component.divisions.length).toBe(2);
      component.removeDivision(0);
      expect(component.divisions.length).toBe(1);
    });

    it('warns and does not submit an invalid form', () => {
      component.onSubmit();
      expect(notifications.showWarning).toHaveBeenCalledWith(
        'Invalid Form',
        'Please check all required fields.',
      );
      expect(flightsService.createFlight).not.toHaveBeenCalled();
      expect(component.flightForm.get('name')!.touched).toBe(true);
    });

    describe('date order', () => {
      it('blocks saving when sign-up starts after it stops, and says why', () => {
        fillValidForm();
        component.flightForm.patchValue({ signup_start_date: new Date('2027-04-02T12:00:00Z') });
        expect(component.flightForm.hasError('signupWindowOrder')).toBe(true);

        component.onSubmit();
        fixture.detectChanges();

        expect(notifications.showWarning).toHaveBeenCalledWith(
          'Invalid Form',
          'Signup start date must be on or before the signup stop date.',
        );
        expect(flightsService.createFlight).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain(
          'Signup stop date must be on or after the signup start date',
        );
      });

      it('warns, but still saves, when sign-up stays open after play starts', () => {
        fillValidForm();
        component.flightForm.patchValue({
          year: 2027,
          signup_stop_date: new Date('2027-04-20T12:00:00Z'),
        });
        fixture.detectChanges();

        expect(component.dateWarnings()).toEqual(['Sign-up stays open after play starts.']);
        expect(fixture.nativeElement.textContent).toContain(
          'Sign-up stays open after play starts.',
        );
        expect(component.flightForm.valid).toBe(true);

        component.onSubmit();
        expect(flightsService.createFlight).toHaveBeenCalled();
      });

      it("warns when the league starts in a different year from the flight's year", () => {
        fillValidForm();
        component.flightForm.patchValue({ year: 2026 });
        expect(component.dateWarnings()).toEqual([
          'Play starts in 2027, but the year is set to 2026.',
        ]);
        expect(component.flightForm.valid).toBe(true);
      });
    });

    it('creates the flight and opens it', () => {
      fillValidForm();
      expect(component.flightForm.valid).toBe(true);

      component.onSubmit();

      expect(flightsService.createFlight).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Monday Flight',
          course_id: 7,
          weeks: 18,
          divisions: [
            {
              id: null,
              name: 'Middle',
              gender: "Men's",
              primary_tee_id: 701,
              secondary_tee_id: 701,
            },
          ],
        }),
      );
      expect(router.navigate).toHaveBeenCalledWith(['/flight'], { queryParams: { id: 42 } });
      expect(component.isLoading()).toBe(false);
    });

    it('shows the API reason when creation fails', () => {
      flightsService.createFlight.mockReturnValue(throwError(() => apiError('Name taken')));
      fillValidForm();
      component.onSubmit();
      expect(notifications.showError).toHaveBeenCalledWith(
        'Error',
        'Failed to create flight: Name taken',
      );
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.isLoading()).toBe(false);
    });

    it('cancel returns home', () => {
      component.cancel();
      expect(router.navigate).toHaveBeenCalledWith(['/']);
    });
  });

  describe('edit mode', () => {
    beforeEach(() => setup('42'));

    const existing = {
      id: 42,
      name: 'Monday Flight',
      year: 2026,
      course_id: 7,
      logo_url: '',
      secretary: 'Sam',
      secretary_email: 'sam@example.com',
      signup_start_date: '2026-03-01T12:00:00Z',
      signup_stop_date: '2026-04-01T12:00:00Z',
      start_date: '2026-04-15T12:00:00Z',
      weeks: 16,
      divisions: [
        { id: 5, name: 'Middle', gender: "Men's", primary_tee_id: 701, secondary_tee_id: 701 },
      ],
    } as unknown as FlightData;

    it('loads the flight and fills the form', () => {
      expect(component.isEditMode()).toBe(true);
      expect(flightsService.getData).toHaveBeenCalledWith(42);
      expect(component.isLoading()).toBe(true);

      flightData$.next(existing);

      expect(component.isLoading()).toBe(false);
      expect(component.flightForm.value.name).toBe('Monday Flight');
      expect(component.flightForm.value.logo_url).toBe('apl_golf_logo.png');
      expect(component.flightForm.value.start_date).toEqual(new Date('2026-04-15T12:00:00Z'));
      expect(component.divisions.length).toBe(1);
      expect(component.divisions.at(0).value.id).toBe(5);
    });

    it('ignores data for a different flight', () => {
      flightData$.next({ ...existing, id: 99 });
      expect(component.flightForm.value.name).toBe('');
    });

    it('updates the flight with its id', () => {
      flightData$.next(existing);
      component.onSubmit();
      expect(flightsService.updateFlight).toHaveBeenCalledWith(
        expect.objectContaining({ id: 42, weeks: 16 }),
      );
      expect(flightsService.createFlight).not.toHaveBeenCalled();
    });

    it('shows an error if the flight fails to load', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      flightData$.error(new Error('boom'));
      expect(notifications.showError).toHaveBeenCalledWith('Error', 'Failed to load flight data');
      expect(component.isLoading()).toBe(false);
    });
  });
});
