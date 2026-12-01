import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Error key set on a flight/tournament form when sign-up starts after it stops. */
export const SIGNUP_WINDOW_ORDER = 'signupWindowOrder';

function toTime(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const time = new Date(value as string | number | Date).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Form-group validator (blocks saving): `signup_start_date` must be on or before
 * `signup_stop_date`. Missing dates are left to `Validators.required`.
 *
 * Compares the dates as entered, before they're converted to Eastern time for the API.
 */
export const signupWindowValidator: ValidatorFn = (
  group: AbstractControl,
): ValidationErrors | null => {
  const start = toTime(group.get('signup_start_date')?.value);
  const stop = toTime(group.get('signup_stop_date')?.value);
  if (start === null || stop === null) return null;
  return start <= stop ? null : { [SIGNUP_WINDOW_ORDER]: true };
};

/**
 * Unusual but allowed date combinations, shown as warnings without blocking saving (admins sometimes
 * keep sign-up open after play starts).
 *
 * @param value the form's raw value
 * @param playDateKey the start-of-play control: `start_date` for flights, `date` for tournaments
 */
export function dateOrderWarnings(
  value: { signup_stop_date?: unknown; year?: unknown } & Record<string, unknown>,
  playDateKey: string,
): string[] {
  const warnings: string[] = [];
  const stop = toTime(value.signup_stop_date);
  const play = toTime(value[playDateKey]);

  if (stop !== null && play !== null && stop > play) {
    warnings.push('Sign-up stays open after play starts.');
  }

  const year = Number(value.year);
  if (play !== null && year && new Date(play).getFullYear() !== year) {
    warnings.push(
      `Play starts in ${new Date(play).getFullYear()}, but the year is set to ${year}.`,
    );
  }

  return warnings;
}
