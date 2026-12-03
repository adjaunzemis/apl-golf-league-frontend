import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

import { placeholderWidth, range } from './skeleton-utils';

/**
 * Placeholder for the body of an info or statistics card while it loads: label/value pairs. Put it
 * inside the real card, so the card's title shows straight away and only the body is a placeholder.
 *
 * ```html
 * <p-card header="Statistics">
 *   @if (statistics(); as stats) { ... } @else { <app-stat-block-skeleton [rows]="4" /> }
 * </p-card>
 * ```
 */
@Component({
  selector: 'app-stat-block-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Skeleton],
  host: {
    class: 'block w-full',
    role: 'status',
    'aria-busy': 'true',
    '[attr.aria-label]': 'label()',
  },
  template: `
    @if (title()) {
      <p-skeleton class="block mb-4" width="50%" height="1.5rem" data-testid="skeleton-title" />
    }
    <div class="flex flex-col gap-3">
      @for (row of rowIndexes(); track row) {
        <div class="flex justify-between items-center gap-4" data-testid="skeleton-row">
          <p-skeleton [width]="width(row)" height="1rem" class="flex-1" />
          <p-skeleton width="3rem" height="1rem" />
        </div>
      }
    </div>
    <span class="sr-only">{{ label() }}</span>
  `,
})
export class StatBlockSkeletonComponent {
  /** Number of label/value rows. */
  readonly rows = input(4);
  /** Show a placeholder heading above the rows (for cards whose title comes from the data). */
  readonly title = input(false);
  /** What's loading, for screen readers. */
  readonly label = input('Loading…');

  protected readonly rowIndexes = computed(() => range(this.rows()));
  protected readonly width = placeholderWidth;
}
