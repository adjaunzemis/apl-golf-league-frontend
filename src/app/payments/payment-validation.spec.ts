import { FormArray, FormControl, FormGroup } from '@angular/forms';

import { isDuplicateGolferRow, uniqueGolfersValidator } from './payment-validation';

describe('uniqueGolfersValidator', () => {
  const rows = (...entries: [string, string][]) =>
    new FormArray(
      entries.map(
        ([golfer, type]) =>
          new FormGroup({ golfer: new FormControl(golfer), type: new FormControl(type) }),
      ),
      uniqueGolfersValidator,
    );

  it('accepts different golfers', () => {
    expect(rows(['Alice', 'Flight Dues'], ['Bob', 'Flight Dues']).errors).toBeNull();
  });

  it('flags the repeated row, not the first one', () => {
    const array = rows(['Alice', 'Flight Dues'], ['Bob', 'Flight Dues'], ['Alice', 'Flight Dues']);
    expect(array.errors).toEqual({ duplicateGolfers: [2] });
    expect(isDuplicateGolferRow(array, 0)).toBe(false);
    expect(isDuplicateGolferRow(array, 2)).toBe(true);
  });

  it('flags the same golfer even with a different payment type', () => {
    expect(rows(['Alice', 'Flight Dues'], ['Alice', 'Tournament-Only Dues']).errors).toEqual({
      duplicateGolfers: [1],
    });
  });

  it('ignores case and surrounding spaces', () => {
    expect(rows(['Alice', 'Member Fee'], [' alice ', 'Member Fee']).errors).toEqual({
      duplicateGolfers: [1],
    });
  });

  it('ignores empty rows', () => {
    expect(rows(['', 'Member Fee'], ['', 'Member Fee']).errors).toBeNull();
  });

  it('clears the error when the repeated row is removed', () => {
    const array = rows(['Alice', 'Flight Dues'], ['Alice', 'Flight Dues']);
    array.removeAt(1);
    expect(array.errors).toBeNull();
  });
});
