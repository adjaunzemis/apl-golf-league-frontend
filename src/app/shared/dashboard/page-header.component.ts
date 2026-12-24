import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

/**
 * The strip at the top of an `app-dashboard`: logo, title, a few key facts and action buttons.
 * Until `title` is known its title and facts are a skeleton of the same height; the actions show
 * straight away.
 *
 * ```html
 * <app-page-header [title]="info()?.name" [logo]="info()?.logo_url" logoAlt="Fairway Hills">
 *   <p-tag value="Week 7 of 16" />
 *   <span>Tee times 4:30 to 5:30 PM</span>
 *   <p-button pageActions label="Course and tees" />
 * </app-page-header>
 * ```
 */
@Component({
  selector: 'app-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Skeleton],
  host: {
    class:
      'flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-4 py-2 shadow-sm bg-surface-0 text-color dark:bg-surface-900',
  },
  template: `
    @if (title(); as title) {
      @if (logo(); as logo) {
        <div class="w-14 shrink-0">
          <img class="course-logo h-11 object-contain" [src]="'assets/' + logo" [alt]="logoAlt()" />
        </div>
      }
      <h1 class="text-xl font-semibold">{{ title }}</h1>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <ng-content />
      </div>
    } @else {
      <div
        class="flex items-center gap-4"
        role="status"
        aria-busy="true"
        [attr.aria-label]="loadingLabel()"
      >
        <p-skeleton size="2.75rem" />
        <p-skeleton width="14rem" height="1.5rem" />
      </div>
    }
    <!-- Actions show straight away (e.g. a season picker), while the title still loads -->
    <div class="ml-auto flex flex-wrap items-center gap-2">
      <ng-content select="[pageActions]" />
    </div>
  `,
})
export class PageHeaderComponent {
  /** `undefined` while loading. */
  readonly title = input<string>();
  /** Path under `assets/`, as the API's `logo_url`. */
  readonly logo = input<string>();
  readonly logoAlt = input('');
  /** What's loading, for screen readers. */
  readonly loadingLabel = input('Loading page');
}
