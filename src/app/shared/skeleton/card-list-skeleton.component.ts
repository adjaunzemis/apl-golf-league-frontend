import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

import { placeholderWidth, range } from './skeleton-utils';

/**
 * Placeholder for a `p-dataview` list (flights, tournaments, officers, sign-ups) while it loads.
 * Matches the list item layout: an optional logo, a title, and a line or two of detail.
 *
 * ```html
 * @if (loading()) {
 *   <app-card-list-skeleton [count]="3" label="Loading flights" />
 * } @else {
 *   <p-dataview ...>
 * }
 * ```
 */
@Component({
  selector: 'app-card-list-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Skeleton],
  host: {
    class: 'block w-full p-4',
    role: 'status',
    'aria-busy': 'true',
    '[attr.aria-label]': 'label()',
  },
  template: `
    @for (item of itemIndexes(); track item; let first = $first) {
      <div
        class="flex flex-row items-center gap-4 p-2"
        [class.border-t]="!first"
        [class.border-gray-300]="!first"
        data-testid="skeleton-item"
      >
        @if (image()) {
          <p-skeleton class="ml-4 shrink-0" size="4.5rem" />
        }
        <div class="flex flex-col gap-2 flex-1 ml-4">
          <p-skeleton [width]="width(item)" height="1.25rem" />
          @for (line of lineIndexes(); track line) {
            <p-skeleton [width]="width(item + line + 1)" height="0.875rem" />
          }
        </div>
      </div>
    }
    <span class="sr-only">{{ label() }}</span>
  `,
})
export class CardListSkeletonComponent {
  /** Number of placeholder list items. */
  readonly count = input(3);
  /** Show a square placeholder for each item's logo. */
  readonly image = input(true);
  /** Detail lines under each item's title. */
  readonly lines = input(2);
  /** What's loading, for screen readers. */
  readonly label = input('Loading…');

  protected readonly itemIndexes = computed(() => range(this.count()));
  protected readonly lineIndexes = computed(() => range(this.lines()));
  protected readonly width = placeholderWidth;
}
