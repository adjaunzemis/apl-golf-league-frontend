import { AbstractControl, FormArray, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Error key set on a golfer-payments FormArray when a golfer is on more than one row. */
export const DUPLICATE_GOLFERS = 'duplicateGolfers';

/**
 * FormArray validator for payment dialogs: each golfer may appear on only one row, whatever the
 * payment type, so a payer can't be charged twice for the same golfer. Names are compared ignoring
 * case and surrounding spaces, as rows are matched to golfers case-insensitively.
 *
 * The error value lists the indexes of the rows that repeat an earlier row, so the dialog can flag
 * those rows: `{ duplicateGolfers: [2] }`. Empty rows are ignored (they fail `required` anyway).
 */
export const uniqueGolfersValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  if (!(control instanceof FormArray)) return null;

  const seen = new Set<string>();
  const duplicateRows: number[] = [];
  control.controls.forEach((row, idx) => {
    const name = String(row.get('golfer')?.value ?? '')
      .trim()
      .toLowerCase();
    if (!name) return;
    if (seen.has(name)) {
      duplicateRows.push(idx);
    } else {
      seen.add(name);
    }
  });

  return duplicateRows.length ? { [DUPLICATE_GOLFERS]: duplicateRows } : null;
};

/** True if row `idx` of a golfer-payments FormArray repeats a golfer from an earlier row. */
export function isDuplicateGolferRow(array: AbstractControl, idx: number): boolean {
  const rows = array.getError(DUPLICATE_GOLFERS) as number[] | null;
  return !!rows?.includes(idx);
}
