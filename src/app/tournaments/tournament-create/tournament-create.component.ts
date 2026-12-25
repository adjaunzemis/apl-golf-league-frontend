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
import { formatDate } from '@angular/common';

import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  SIGNUP_WINDOW_ORDER,
  dateOrderWarnings,
  signupWindowValidator,
} from 'src/app/shared/date-validation';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToggleButtonModule } from 'primeng/togglebutton';

import { TournamentsService } from '../tournaments.service';
import { CoursesService, courseTeeOptions } from '../../courses/courses.service';
import { TournamentCreate, TournamentData } from '../../shared/tournament.model';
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

/**
 * New and edited tournaments (#415): details, dates, format, entry fees, secretary and divisions
 * in sections that fit a laptop screen, and collapse to summaries on a phone. The dates and
 * divisions are the same parts as the flight form's.
 */
@Component({
  selector: 'app-tournament-create',
  imports: [
    ReactiveFormsModule,
    RouterModule,
    SelectModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    ToggleButtonModule,
    SectionErrorComponent,
    PageHeaderComponent,
    FormSectionComponent,
    EventDatesComponent,
    DivisionsTableComponent,
    FieldErrorComponent,
  ],
  templateUrl: './tournament-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TournamentCreateComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private fb = inject(FormBuilder);
  private tournamentsService = inject(TournamentsService);
  private coursesService = inject(CoursesService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  tournamentForm!: FormGroup;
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
  /** The tournament being edited, from TournamentsService. */
  readonly tournamentData = this.tournamentsService.tournament;
  private readonly saving = signal(false);
  /** Saving, or (when editing) waiting for the tournament to load. */
  readonly isLoading = computed(
    () =>
      this.saving() ||
      (this.isEditMode() && !this.tournamentData.value() && !this.tournamentData.error()),
  );
  /** The form is filled from the loaded tournament once, so later reloads never overwrite edits. */
  private populated = false;
  isEditMode = signal(false);
  tournamentId: number | null = null;

  /** Save was pressed: invalid sections open on a phone. */
  readonly submitted = signal(false);
  private locale = inject(LOCALE_ID);

  /** The format toggles, in the order they show. */
  readonly formats = [
    { control: 'shotgun', label: 'Shotgun' },
    { control: 'strokeplay', label: 'Strokeplay' },
    { control: 'scramble', label: 'Scramble' },
    { control: 'shamble', label: 'Shamble' },
    { control: 'individual', label: 'Individual' },
    { control: 'ryder_cup', label: 'Ryder Cup' },
    { control: 'chachacha', label: 'Cha Cha Cha' },
  ];

  private destroyRef = inject(DestroyRef);

  constructor() {
    // Edit mode: fill the form once this tournament's data has loaded
    effect(() => {
      const data = this.tournamentData.value();
      untracked(() => {
        if (data && data.id === this.tournamentId && !this.populated) {
          this.populated = true;
          this.cdr.markForCheck();
          this.populateForm(data);
        }
      });
    });

    // When tees are loaded or cleared, update all division tee controls
    effect(() => {
      const currentTees = this.tees();
      if (this.tournamentForm) {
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
      this.tournamentId = +id;
      this.isEditMode.set(true);
      this.loadTournamentData(this.tournamentId);
    } else {
      // Add at least one division by default for create mode
      this.addDivision();
    }
  }

  private initForm() {
    const currentYear = new Date().getFullYear();
    this.tournamentForm = this.fb.group(
      {
        name: ['', Validators.required],
        year: [currentYear, [Validators.required, Validators.min(2000)]],
        course_id: [null, Validators.required],
        logo_url: ['apl_golf_logo.png', Validators.required],
        secretary: ['', Validators.required],
        secretary_email: ['', [Validators.required, Validators.email]],
        signup_start_date: [null, Validators.required],
        signup_stop_date: [null, Validators.required],
        date: [null, Validators.required],
        members_entry_fee: [0, [Validators.required, Validators.min(0)]],
        non_members_entry_fee: [0, [Validators.required, Validators.min(0)]],
        bestball: [0, [Validators.required, Validators.min(0), Validators.max(4)]],
        shotgun: [false],
        strokeplay: [false],
        scramble: [false],
        shamble: [false],
        individual: [false],
        ryder_cup: [false],
        chachacha: [false],
        locked: [false],
        divisions: this.fb.array([]),
      },
      { validators: signupWindowValidator },
    );

    // Watch course changes to load tees
    this.tournamentForm
      .get('course_id')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((courseId) => {
        this.cdr.markForCheck();
        this.selectedCourseId.set(courseId || null);
        if (courseId) {
          this.coursesService.getCourse(courseId);
        }
      });
  }

  private loadTournamentData(id: number) {
    this.tournamentsService.getTournament(id);
  }

  private populateForm(tournament: TournamentData) {
    this.tournamentForm.patchValue({
      name: tournament.name,
      year: tournament.year,
      course_id: tournament.course_id,
      logo_url: tournament.logo_url || 'apl_golf_logo.png',
      secretary: tournament.secretary,
      secretary_email: tournament.secretary_email,
      signup_start_date: new Date(tournament.signup_start_date),
      signup_stop_date: new Date(tournament.signup_stop_date),
      date: new Date(tournament.date),
      members_entry_fee: tournament.members_entry_fee,
      non_members_entry_fee: tournament.non_members_entry_fee,
      bestball: tournament.bestball,
      shotgun: tournament.shotgun,
      strokeplay: tournament.strokeplay,
      scramble: tournament.scramble,
      shamble: tournament.shamble,
      individual: tournament.individual,
      ryder_cup: tournament.ryder_cup,
      chachacha: tournament.chachacha,
      locked: false,
    });

    // Clear existing divisions and add from data
    while (this.divisions.length) {
      this.divisions.removeAt(0);
    }

    tournament.divisions.forEach((div) => {
      this.divisions.push(divisionGroup(this.fb, () => this.tees(), div));
    });
    syncAllTeeControls(this.divisions, this.tees());
  }

  /** True once either sign-up date has been touched and the start is after the stop. */
  showSignupWindowError(): boolean {
    const touched =
      this.tournamentForm.get('signup_start_date')?.touched ||
      this.tournamentForm.get('signup_stop_date')?.touched;
    return !!touched && this.tournamentForm.hasError(SIGNUP_WINDOW_ORDER);
  }

  /** Unusual but allowed dates, shown as warnings (they don't block saving). */
  dateWarnings(): string[] {
    return dateOrderWarnings(this.tournamentForm.getRawValue(), 'date');
  }

  get divisions() {
    return this.tournamentForm.get('divisions') as FormArray;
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
    return showsError(this.tournamentForm.get(name));
  }

  /** "2 things to fix" beside Save, once something has been touched; empty when there's nothing. */
  fixCount(): string {
    const count = formErrorCount(this.tournamentForm);
    return count > 0 && (this.submitted() || this.tournamentForm.touched) ? thingsToFix(count) : '';
  }

  /** Whether a section has a touched field with an error, for its summary on a phone. */
  invalid(names: string[]): boolean {
    return (
      (this.submitted() || names.some((name) => this.tournamentForm.get(name)?.touched)) &&
      (hasInvalid(this.tournamentForm, names) ||
        (names.includes('signup_stop_date') && this.tournamentForm.hasError(SIGNUP_WINDOW_ORDER)))
    );
  }

  /** What each section holds, for its summary on a phone. */
  summary(section: 'tournament' | 'dates' | 'format' | 'secretary' | 'divisions'): string {
    const value = this.tournamentForm.getRawValue();
    const day = (date: Date | null) => (date ? formatDate(date, 'MMM d', this.locale) : '?');
    switch (section) {
      case 'tournament': {
        const course = this.courses().find((c) => c.id === value.course_id)?.name;
        return [value.name && `${value.name} ${value.year}`, course].filter(Boolean).join(', ');
      }
      case 'dates':
        return value.date || value.signup_start_date
          ? `${day(value.date)}, sign-ups ${day(value.signup_start_date)} to ${day(value.signup_stop_date)}`
          : '';
      case 'format': {
        const formats = this.formats.filter((f) => value[f.control]).map((f) => f.label);
        return [
          ...formats,
          `$${value.members_entry_fee ?? 0} members`,
          `$${value.non_members_entry_fee ?? 0} non-members`,
        ].join(', ');
      }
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
    if (this.tournamentForm.invalid) {
      this.tournamentForm.markAllAsTouched();
      this.notificationService.showWarning(
        'Invalid Form',
        this.tournamentForm.hasError(SIGNUP_WINDOW_ORDER)
          ? 'Signup start date must be on or before the signup stop date.'
          : 'Please check all required fields.',
      );
      return;
    }

    this.saving.set(true);
    const tournamentData: TournamentCreate = this.tournamentForm.getRawValue();

    // Adjust dates to ET
    if (tournamentData.signup_start_date) {
      tournamentData.signup_start_date = toEasternTime(tournamentData.signup_start_date);
    }
    if (tournamentData.signup_stop_date) {
      tournamentData.signup_stop_date = toEasternTime(tournamentData.signup_stop_date);
    }
    if (tournamentData.date) {
      tournamentData.date = toEasternTime(tournamentData.date);
    }

    if (this.isEditMode()) {
      tournamentData.id = this.tournamentId!;
      this.tournamentsService.updateTournament(tournamentData).subscribe({
        next: (res) => {
          this.cdr.markForCheck();
          this.saving.set(false);
          this.notificationService.showSuccess('Success', 'Tournament updated successfully!');
          this.router.navigate(['/tournament'], { queryParams: { id: res.id } });
        },
        error: () => {
          this.cdr.markForCheck();
          this.saving.set(false); // errorInterceptor has shown the error
        },
      });
    } else {
      this.tournamentsService.createTournament(tournamentData).subscribe({
        next: (res) => {
          this.cdr.markForCheck();
          this.saving.set(false);
          this.notificationService.showSuccess('Success', 'Tournament created successfully!');
          this.router.navigate(['/tournament'], { queryParams: { id: res.id } });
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
