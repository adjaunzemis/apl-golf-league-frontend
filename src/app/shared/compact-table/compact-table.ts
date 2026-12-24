/**
 * The dense table style for the dashboard pages (#391). Pass the tokens to a `p-table` with
 * `[dt]="compactTable"` and describe its columns as `CompactColumn`s:
 *
 * ```html
 * <p-table [dt]="compactTable" [value]="rows">
 *   <ng-template #header>
 *     <tr class="sticky top-0 z-1">
 *       @for (column of columns; track column.label) {
 *         <th
 *           [class]="headerClass(column)"
 *           [pSortableColumn]="column.field"
 *           [pTooltip]="column.title"
 *           [tooltipDisabled]="!column.title"
 *           tooltipEvent="both"
 *           tooltipPosition="top"
 *         >
 *           <span [attr.aria-hidden]="column.title ? 'true' : null">{{ column.label }}</span>
 *           @if (column.title) {
 *             <span class="sr-only">{{ column.title }}</span>
 *           }
 *           <p-sorticon class="ml-1" [field]="column.field" />
 *         </th>
 *       }
 *     </tr>
 *   </ng-template>
 *   <ng-template #body let-row>
 *     <tr>
 *       @for (column of columns; track column.label) {
 *         <td [class]="columnClass(column)">{{ cellText(column, row) }}</td>
 *       }
 *     </tr>
 *   </ng-template>
 * </p-table>
 * ```
 *
 * Put `@container` on an element around the table, so columns hide by the table's own width.
 * Rows that are tap targets (they open something) add `pointer-coarse:h-11`, for 44 px on touch.
 */

/** Scoped design tokens for a compact `p-table`: about 36 px rows and muted headers. */
export const compactTable = {
  headerCell: {
    padding: '0.5rem 0.625rem',
    color: '{text.muted.color}',
  },
  bodyCell: {
    padding: '0.5rem 0.625rem',
    fontSize: '0.875rem',
  },
};

/** The panel width below which a column hides, as a Tailwind container size. */
export type ColumnBreakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';

export interface CompactColumn<T> {
  /** The row property it sorts by, and shows unless `format` is given. */
  field: keyof T & string;
  /** What the header shows, e.g. "Avg pts". Unique within the table. */
  label: string;
  /** The full name, when `label` is shortened: shown on hover and focus, read by screen readers. */
  title?: string;
  /** Right-aligned, with digits of equal width. */
  numeric?: boolean;
  /** Hide the column when the container is narrower than this. Omit to always show it. */
  hideBelow?: ColumnBreakpoint;
  /** The cell text; defaults to the value as it is. */
  format?: (row: T) => string;
}

// Whole class names, so Tailwind finds them in this file
const HIDE_BELOW: Record<ColumnBreakpoint, string> = {
  xs: 'hidden @xs:table-cell',
  sm: 'hidden @sm:table-cell',
  md: 'hidden @md:table-cell',
  lg: 'hidden @lg:table-cell',
  xl: 'hidden @xl:table-cell',
  '2xl': 'hidden @2xl:table-cell',
  '3xl': 'hidden @3xl:table-cell',
  '4xl': 'hidden @4xl:table-cell',
};

/** Classes for a column's header and body cells. */
export function columnClass<T>(column: CompactColumn<T>): string {
  return [
    column.numeric ? 'text-right tabular-nums' : 'text-left',
    column.hideBelow ? HIDE_BELOW[column.hideBelow] : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** Classes for a column's header cell: smaller than the body, on one line unless the table is narrow. */
export function headerClass<T>(column: CompactColumn<T>): string {
  return `${columnClass(column)} text-[0.8125rem] font-medium @md:whitespace-nowrap`;
}

/** A column's cell text. */
export function cellText<T>(column: CompactColumn<T>, row: T): string {
  return column.format ? column.format(row) : String(row[column.field] ?? '');
}

/**
 * For a row that opens something: a click anywhere on it clicks the row's real link, marked
 * `data-row-link`, so the link is what keyboards, screen readers and "open in new tab" use.
 * Clicks on the row's other links and buttons, and text selection, are left alone.
 *
 * ```html
 * <tr class="cursor-pointer hover:bg-emphasis pointer-coarse:h-11" (click)="clickRowLink($event)">
 *   <td><a data-row-link routerLink="/flight" [queryParams]="{ id: flight.id }">...</a></td>
 * ```
 */
export function clickRowLink(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element) || target.closest('a, button, input, select, textarea')) {
    return;
  }
  if (window.getSelection()?.toString()) {
    return;
  }
  const row = event.currentTarget;
  if (row instanceof HTMLElement) {
    row.querySelector<HTMLElement>('[data-row-link]')?.click();
  }
}
