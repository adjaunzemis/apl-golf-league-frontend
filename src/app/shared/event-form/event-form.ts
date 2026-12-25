import { ChangeDetectorRef, DestroyRef, effect } from '@angular/core';
import { Subscription } from 'rxjs';
import { AbstractControl, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';

import { Tee } from '../tee.model';
import { SIGNUP_WINDOW_ORDER } from '../date-validation';

/**
 * What the flight and tournament forms share (#415): their divisions, the time zone of their
 * dates, and the count of things to fix beside Save.
 */

export const GENDER_OPTIONS = [
  { label: "Men's", value: "Men's" },
  { label: "Ladies'", value: "Ladies'" },
];

/** A division as the API sends it, for filling the form when editing. */
export interface DivisionValue {
  id: number | null;
  name: string;
  gender: string | null;
  primary_tee_id: number | null;
  secondary_tee_id: number | null;
}

/**
 * One division's controls. Its tees stay disabled until it has a gender and the course's tees
 * have loaded; a new gender clears the tees, since they're filtered by gender.
 */
export function divisionGroup(
  fb: FormBuilder,
  tees: () => Tee[],
  division?: DivisionValue,
): FormGroup {
  const group = fb.group({
    id: [division?.id ?? null],
    name: [division?.name ?? '', Validators.required],
    gender: [division?.gender ?? null, Validators.required],
    primary_tee_id: [
      { value: division?.primary_tee_id ?? null, disabled: !division },
      Validators.required,
    ],
    secondary_tee_id: [
      { value: division?.secondary_tee_id ?? null, disabled: !division },
      Validators.required,
    ],
  });
  group.get('gender')?.valueChanges.subscribe(() => {
    syncTeeControls(group, tees());
    group.get('primary_tee_id')?.setValue(null);
    group.get('secondary_tee_id')?.setValue(null);
  });
  return group;
}

/** Turns a division's tee pickers on once it has a gender and there are tees to pick. */
export function syncTeeControls(division: FormGroup, tees: Tee[]): void {
  const enabled = !!division.get('gender')?.value && tees.length > 0;
  for (const name of ['primary_tee_id', 'secondary_tee_id']) {
    const control = division.get(name);
    if (enabled) {
      control?.enable({ emitEvent: false });
    } else {
      control?.disable({ emitEvent: false });
    }
  }
}

export function syncAllTeeControls(divisions: FormArray, tees: Tee[]): void {
  for (const control of divisions.controls) {
    syncTeeControls(control as FormGroup, tees);
  }
}

/** The course's tees a division of this gender can play. */
export function teesFor(tees: Tee[], gender: string | null | undefined): Tee[] {
  return gender ? tees.filter((tee) => tee.gender === gender) : [];
}

/**
 * The same wall-clock time in Eastern time, which the league's dates are in: 8:00 AM picked in
 * any time zone is sent as 8:00 AM Eastern.
 */
export function toEasternTime(date: Date): Date {
  const localDate = new Date(date);
  const nyDate = new Date(localDate.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const offset = localDate.getTime() - nyDate.getTime();
  return new Date(localDate.getTime() + offset);
}

/** Invalid fields (enabled ones only), plus a sign-up window that ends before it opens. */
export function formErrorCount(form: FormGroup): number {
  const count = (control: AbstractControl): number => {
    if (control.disabled) {
      return 0;
    }
    if (control instanceof FormGroup || control instanceof FormArray) {
      return Object.values(control.controls).reduce((sum, child) => sum + count(child), 0);
    }
    return control.invalid ? 1 : 0;
  };
  return count(form) + (form.hasError(SIGNUP_WINDOW_ORDER) ? 1 : 0);
}

/** "1 thing to fix", "3 things to fix". */
export function thingsToFix(count: number): string {
  return `${count} ${count === 1 ? 'thing' : 'things'} to fix`;
}

/** Whether any control under this one is invalid, for a section's summary and opening it. */
export function hasInvalid(form: FormGroup, names: string[]): boolean {
  return names.some((name) => {
    const control = form.get(name);
    return !!control && control.enabled && control.invalid;
  });
}

/**
 * Repaints an OnPush component that shows part of a form whenever the form's value, status or
 * touched state changes, e.g. when the page marks everything touched on Save.
 */
export function repaintOnFormEvents(
  form: () => AbstractControl,
  cdr: ChangeDetectorRef,
  destroyRef: DestroyRef,
): void {
  let subscription: Subscription | undefined;
  effect(() => {
    subscription?.unsubscribe();
    subscription = form().events.subscribe(() => cdr.markForCheck());
  });
  destroyRef.onDestroy(() => subscription?.unsubscribe());
}
