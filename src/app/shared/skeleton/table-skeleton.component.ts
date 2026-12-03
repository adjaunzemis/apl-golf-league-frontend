import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

import { placeholderWidth, range } from './skeleton-utils';

/**
 * Placeholder for a table while it loads for the first time. For a refresh (rows already showing),
 * keep the rows and use the table's `[loading]` overlay instead.
 *
 * For a `p-table`, put it in the `#emptymessage` template with `[header]="false"`, so the table's
 * real caption, search box and column headers stay on screen above the placeholder rows:
 *
 * ```html
 * <p-table [value]="rows" [loading]="loading && rows.length > 0">
 *   ...
 *   <ng-template #emptymessage>
 *     <tr>
 *       <td colspan="4">
 *         @if (loading) {
 *           <app-table-skeleton [rows]="5" [cols]="4" [header]="false" label="Loading payments" />
 *         } @else {
 *           <div class="text-center p-4">No payments found.</div>
 *         }
 *       </td>
 *     </tr>
 *   </ng-template>
 * </p-table>
 * ```
 *
 * For a table inside a card whose data hasn't loaded at all, render it in place of the table
 * (with its own header row) until the data arrives.
 */
@Component({
  selector: 'app-table-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Skeleton],
  host: {
    class: 'block w-full',
    role: 'status',
    'aria-busy': 'true',
    '[attr.aria-label]': 'label()',
  },
  template: `
    @if (header()) {
      <div
        class="flex gap-4 px-3 py-3 border-b border-gray-300 dark:border-gray-600"
        data-testid="skeleton-header"
      >
        @for (col of colIndexes(); track col) {
          <div class="flex-1"><p-skeleton width="60%" height="1rem" /></div>
        }
      </div>
    }
    @for (row of rowIndexes(); track row) {
      <div
        class="flex gap-4 px-3 py-3 border-b border-gray-200 dark:border-gray-700"
        data-testid="skeleton-row"
      >
        @for (col of colIndexes(); track col) {
          <div class="flex-1"><p-skeleton [width]="width(row + col)" height="1rem" /></div>
        }
      </div>
    }
    <span class="sr-only">{{ label() }}</span>
  `,
})
export class TableSkeletonComponent {
  /** Number of placeholder body rows. */
  readonly rows = input(5);
  /** Number of columns; match the real table's so the layout doesn't shift. */
  readonly cols = input(4);
  /** Show a placeholder header row. */
  readonly header = input(true);
  /** What's loading, for screen readers. */
  readonly label = input('Loading…');

  protected readonly rowIndexes = computed(() => range(this.rows()));
  protected readonly colIndexes = computed(() => range(this.cols()));
  protected readonly width = placeholderWidth;
}
