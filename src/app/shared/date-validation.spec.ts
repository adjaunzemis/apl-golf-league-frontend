import { FormControl, FormGroup } from '@angular/forms';

import { dateOrderWarnings, signupWindowValidator } from './date-validation';

describe('signupWindowValidator', () => {
  const form = (start: Date | null, stop: Date | null) =>
    new FormGroup(
      {
        signup_start_date: new FormControl<Date | null>(start),
        signup_stop_date: new FormControl<Date | null>(stop),
      },
      { validators: signupWindowValidator },
    );

  it('accepts a start before the stop', () => {
    expect(form(new Date(2027, 3, 1), new Date(2027, 3, 15)).errors).toBeNull();
  });

  it('accepts the same start and stop', () => {
    const d = new Date(2027, 3, 1, 9, 0);
    expect(form(d, new Date(d)).errors).toBeNull();
  });

  it('rejects a start after the stop', () => {
    expect(form(new Date(2027, 3, 15), new Date(2027, 3, 1)).errors).toEqual({
      signupWindowOrder: true,
    });
  });

  it('leaves missing dates to the required validator', () => {
    expect(form(null, new Date(2027, 3, 1)).errors).toBeNull();
    expect(form(new Date(2027, 3, 1), null).errors).toBeNull();
  });

  it('updates as the dates change', () => {
    const f = form(new Date(2027, 3, 15), new Date(2027, 3, 1));
    f.controls.signup_stop_date.setValue(new Date(2027, 3, 20));
    expect(f.valid).toBe(true);
  });
});

describe('dateOrderWarnings', () => {
  const value = (stop: Date | null, play: Date | null, year = 2027) => ({
    year,
    signup_stop_date: stop,
    start_date: play,
  });

  it('has no warnings for sign-up closing before play', () => {
    expect(
      dateOrderWarnings(value(new Date(2027, 3, 20), new Date(2027, 4, 3)), 'start_date'),
    ).toEqual([]);
  });

  it('allows sign-up to close the moment play starts', () => {
    const d = new Date(2027, 4, 3, 17, 0);
    expect(dateOrderWarnings(value(d, new Date(d)), 'start_date')).toEqual([]);
  });

  it('warns when sign-up stays open after play starts', () => {
    expect(
      dateOrderWarnings(value(new Date(2027, 4, 10), new Date(2027, 4, 3)), 'start_date'),
    ).toEqual(['Sign-up stays open after play starts.']);
  });

  it("warns when play starts in a different year from the form's year", () => {
    expect(
      dateOrderWarnings(value(new Date(2027, 3, 20), new Date(2028, 4, 3)), 'start_date'),
    ).toEqual(['Play starts in 2028, but the year is set to 2027.']);
  });

  it('uses the given start-of-play control', () => {
    expect(
      dateOrderWarnings(
        { year: 2027, signup_stop_date: new Date(2027, 5, 2), date: new Date(2027, 5, 1) },
        'date',
      ),
    ).toEqual(['Sign-up stays open after play starts.']);
  });

  it('ignores missing dates', () => {
    expect(dateOrderWarnings(value(null, null), 'start_date')).toEqual([]);
  });
});
