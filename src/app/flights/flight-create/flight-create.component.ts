import {
  Component,
  OnInit,
  inject,
  signal,
  computed,
  effect,
  untracked,
  DestroyRef,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  LOCALE_ID,
} from '@angular/core';

import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  SIGNUP_WINDOW_ORDER,
  dateOrderWarnings,
  signupWindowValidator,
} from 'src/app/shared/date-validation';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { formatDate } from '@angular/common';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { Checkbox } from 'primeng/checkbox';

import { FlightsService } from '../flights.service';
import { CoursesService, courseTeeOptions } from '../../courses/courses.service';
import { FlightCreate, FlightData } from '../../shared/flight.model';
import { Tee } from '../../shared/tee.model';
import { NotificationService } from '../../notifications/notification.service';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { FormSectionComponent } from 'src/app/shared/event-form/form-section.component';
import { EventDatesComponent } from 'src/app/shared/event-form/event-dates.component';
import { DivisionsTableComponent } from 'src/app/shared/event-form/divisions-table.component';
import { FieldErrorComponent, showsError } from 'src/app/shared/event-form/field-error.component';
import {
  divisionGroup,
  formErrorCount,
  hasInvalid,
  syncAllTeeControls,
  teesFor,
  thingsToFix,
  toEasternTime,
} from 'src/app/shared/event-form/event-form';

import { LoggerService } from 'src/app/shared/logger.service';

/**
 * New and edited flights (#415): details, dates, secretary and divisions in sections that fit a
 * laptop screen, and collapse to summaries on a phone. Errors show under their fields, with a
 * count beside Save.
 */
@Component({
  selector: 'app-flight-create',
  imports: [
    ReactiveFormsModule,
    RouterModule,
    SelectModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    Checkbox,
    SectionErrorComponent,
    PageHeaderComponent,
    FormSectionComponent,
    EventDatesComponent,
    DivisionsTableComponent,
    FieldErrorComponent,
  ],
  templateUrl: './flight-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FlightCreateComponent implements OnInit {
  private log = inject(LoggerService).scoped('FlightCreateComponent');
  private cdr = inject(ChangeDetectorRef);
  private fb = inject(FormBuilder);
  private flightsService = inject(FlightsService);
  private coursesService = inject(CoursesService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  flightForm!: FormGroup;
  /** The course list, by name. */
  readonly courseList = this.coursesService.courses;
  readonly courses = computed(() =>
    [...(this.courseList.value() ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
  );
  /** The chosen course's details, which list its tees. */
  readonly courseDetails = this.coursesService.course;
  private readonly selectedCourseId = signal<number | null>(null);
  /** Tees on the chosen course; empty until it's chosen and its details have loaded. */
  readonly tees = computed<Tee[]>(() => {
    const course = this.courseDetails.value();
    return course && course.id === this.selectedCourseId() ? courseTeeOptions(course) : [];
  });
  /** The flight being edited, from FlightsService. */
  readonly flightData = this.flightsService.data;
  private readonly saving = signal(false);
  /** Saving, or (when editing) waiting for the flight to load. */
  readonly isLoading = computed(
    () =>
      this.saving() || (this.isEditMode() && !this.flightData.value() && !this.flightData.error()),
  );
  /** The form is filled from the loaded flight once, so later reloads never overwrite edits. */
  private populated = false;
  isEditMode = signal(false);
  flightId: number | null = null;

  /** Save was pressed: invalid sections open on a phone. */
  readonly submitted = signal(false);
  private locale = inject(LOCALE_ID);

  private destroyRef = inject(DestroyRef);

  constructor() {
    // Edit mode: fill the form once this flight's data has loaded
    effect(() => {
      const data = this.flightData.value();
      untracked(() => {
        if (data && data.id === this.flightId && !this.populated) {
          this.populated = true;
          this.cdr.markForCheck();
          this.populateForm(data);
        }
      });
    });

    // When tees are loaded or cleared, update all division tee controls
    effect(() => {
      const currentTees = this.tees();
      if (this.flightForm) {
        syncAllTeeControls(this.divisions, currentTees);
      }
    });
  }

  ngOnInit() {
    this.initForm();
    this.coursesService.getCourses();

    // Check for edit mode
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.flightId = +id;
      this.isEditMode.set(true);
      this.loadFlightData(this.flightId);
    } else {
      // Add at least one division by default for create mode
      this.addDivision();
    }
  }

  private initForm() {
    const currentYear = new Date().getFullYear();
    this.flightForm = this.fb.group(
      {
        name: ['', Validators.required],
        year: [currentYear, [Validators.required, Validators.min(2000)]],
        course_id: [null, Validators.required],
        logo_url: ['apl_golf_logo.png', Validators.required],
        secretary: ['', Validators.required],
        secretary_email: ['', [Validators.required, Validators.email]],
        secretary_phone: [''],
        signup_start_date: [null, Validators.required],
        signup_stop_date: [null, Validators.required],
        start_date: [null, Validators.required],
        weeks: [18, [Validators.required, Validators.min(1)]],
        tee_times: [''],
        locked: [false],
        is_playoff: [false],
        divisions: this.fb.array([]),
      },
      { validators: signupWindowValidator },
    );

    // Watch course changes to load tees
    this.flightForm
      .get('course_id')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((courseId) => {
        this.cdr.markForCheck();
        this.log.debug('Course changed to:', courseId);
        this.selectedCourseId.set(courseId || null);
        if (courseId) {
          this.coursesService.getCourse(courseId);
        }
      });
  }

  private loadFlightData(id: number) {
    this.flightsService.getData(id);
  }

  private populateForm(flight: FlightData) {
    this.flightForm.patchValue({
      name: flight.name,
      year: flight.year,
      course_id: flight.course_id,
      logo_url: flight.logo_url || 'apl_golf_logo.png',
      secretary: flight.secretary,
      secretary_email: flight.secretary_email,
      secretary_phone: flight.secretary_phone || '',
      signup_start_date: new Date(flight.signup_start_date),
      signup_stop_date: new Date(flight.signup_stop_date),
      start_date: new Date(flight.start_date),
      weeks: flight.weeks,
      tee_times: flight.tee_times || '',
      locked: false, // Assuming default or fetch if available
      is_playoff: flight.is_playoff ?? false,
    });

    // Clear existing divisions and add from flight data
    while (this.divisions.length) {
      this.divisions.removeAt(0);
    }

    flight.divisions.forEach((div) => {
      this.divisions.push(divisionGroup(this.fb, () => this.tees(), div));
    });
    syncAllTeeControls(this.divisions, this.tees());
  }

  get divisions() {
    return this.flightForm.get('divisions') as FormArray;
  }

  /** True once either sign-up date has been touched and the start is after the stop. */
  showSignupWindowError(): boolean {
    const touched =
      this.flightForm.get('signup_start_date')?.touched ||
      this.flightForm.get('signup_stop_date')?.touched;
    return !!touched && this.flightForm.hasError(SIGNUP_WINDOW_ORDER);
  }

  /** Unusual but allowed dates, shown as warnings (they don't block saving). */
  dateWarnings(): string[] {
    return dateOrderWarnings(this.flightForm.getRawValue(), 'start_date');
  }

  addDivision() {
    this.divisions.push(divisionGroup(this.fb, () => this.tees()));
  }

  removeDivision(index: number) {
    this.divisions.removeAt(index);
  }

  getFilteredTees(gender: string): Tee[] {
    return teesFor(this.tees(), gender);
  }

  /** A field's error shows under it once it's touched. */
  shows(name: string): boolean {
    return showsError(this.flightForm.get(name));
  }

  /** "2 things to fix" beside Save, once something has been touched; empty when there's nothing. */
  fixCount(): string {
    const count = formErrorCount(this.flightForm);
    return count > 0 && (this.submitted() || this.flightForm.touched) ? thingsToFix(count) : '';
  }

  /** Whether a section has a touched field with an error, for its summary on a phone. */
  invalid(names: string[]): boolean {
    return (
      (this.submitted() || names.some((name) => this.flightForm.get(name)?.touched)) &&
      (hasInvalid(this.flightForm, names) ||
        (names.includes('signup_stop_date') && this.flightForm.hasError(SIGNUP_WINDOW_ORDER)))
    );
  }

  /** What each section holds, for its summary on a phone. */
  summary(section: 'flight' | 'dates' | 'secretary' | 'divisions'): string {
    const value = this.flightForm.getRawValue();
    const day = (date: Date | null) => (date ? formatDate(date, 'MMM d', this.locale) : '?');
    switch (section) {
      case 'flight': {
        const course = this.courses().find((c) => c.id === value.course_id)?.name;
        return [
          value.name && `${value.name} ${value.year}`,
          course,
          value.weeks && `${value.weeks} weeks`,
        ]
          .filter(Boolean)
          .join(', ');
      }
      case 'dates':
        return value.start_date || value.signup_start_date
          ? `Starts ${day(value.start_date)}, sign-ups ${day(value.signup_start_date)} to ${day(value.signup_stop_date)}`
          : '';
      case 'secretary':
        return [value.secretary, !value.secretary_email && 'email missing']
          .filter(Boolean)
          .join(', ');
      case 'divisions':
        return this.divisions.controls
          .map((division) => division.get('name')?.value)
          .filter(Boolean)
          .join(', ');
    }
  }

  onSubmit() {
    this.submitted.set(true);
    if (this.flightForm.invalid) {
      this.flightForm.markAllAsTouched();
      this.notificationService.showWarning(
        'Invalid Form',
        this.flightForm.hasError(SIGNUP_WINDOW_ORDER)
          ? 'Signup start date must be on or before the signup stop date.'
          : 'Please check all required fields.',
      );
      return;
    }

    this.saving.set(true);
    const flightData: FlightCreate = this.flightForm.getRawValue();

    // Adjust dates to appropriate Eastern Time values
    if (flightData.signup_start_date) {
      flightData.signup_start_date = toEasternTime(flightData.signup_start_date);
    }
    if (flightData.signup_stop_date) {
      flightData.signup_stop_date = toEasternTime(flightData.signup_stop_date);
    }
    if (flightData.start_date) {
      flightData.start_date = toEasternTime(flightData.start_date);
    }

    if (this.isEditMode()) {
      flightData.id = this.flightId!;
      this.flightsService.updateFlight(flightData).subscribe({
        next: (res) => {
          this.cdr.markForCheck();
          this.saving.set(false);
          this.notificationService.showSuccess('Success', 'Flight updated successfully!');
          this.router.navigate(['/flight'], { queryParams: { id: res.id } });
        },
        error: () => {
          this.cdr.markForCheck();
          this.saving.set(false); // errorInterceptor has shown the error
        },
      });
    } else {
      this.flightsService.createFlight(flightData).subscribe({
        next: (res) => {
          this.cdr.markForCheck();
          this.saving.set(false);
          this.notificationService.showSuccess('Success', 'Flight created successfully!');
          this.router.navigate(['/flight'], { queryParams: { id: res.id } });
        },
        error: () => {
          this.cdr.markForCheck();
          this.saving.set(false); // errorInterceptor has shown the error
        },
      });
    }
  }

  cancel() {
    this.router.navigate(['/']);
  }
}
