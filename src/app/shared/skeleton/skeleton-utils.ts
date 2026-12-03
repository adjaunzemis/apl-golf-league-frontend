/** `[0, 1, ..., n - 1]`, for `@for` loops over a number of placeholder rows. */
export function range(n: number): number[] {
  return Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => i);
}

/**
 * Widths that vary from row to row, so placeholder text looks like text rather than a striped
 * block. Deterministic, so it doesn't change between renders.
 */
const WIDTHS = ['75%', '55%', '90%', '65%', '80%', '45%'];

export function placeholderWidth(index: number): string {
  return WIDTHS[index % WIDTHS.length];
}
