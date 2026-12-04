import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonModule } from 'primeng/button';

/**
 * Shown inside a card or table in place of its skeleton when that section's request failed.
 * The error interceptor has already shown a toast with the reason, so keep the message short.
 *
 * ```html
 * @if (state.value(); as v) { ... }
 * @else if (state.error()) { <app-section-error message="Couldn't load teams" (retry)="state.retry()" /> }
 * @else { <app-card-list-skeleton label="Loading teams" /> }
 * ```
 */
@Component({
  selector: 'app-section-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule],
  host: { class: 'block w-full', role: 'alert' },
  template: `
    <div class="flex flex-col items-center gap-2 px-4 py-6 text-center">
      <span class="text-gray-600 dark:text-gray-300">
        <i class="pi pi-exclamation-circle mr-2" aria-hidden="true"></i>{{ message() }}
      </span>
      @if (retryable()) {
        <p-button
          label="Retry"
          icon="pi pi-refresh"
          size="small"
          severity="secondary"
          [text]="true"
          (onClick)="retry.emit()"
        />
      }
    </div>
  `,
})
export class SectionErrorComponent {
  /** What failed, e.g. "Couldn't load teams". */
  readonly message = input.required<string>();
  /** Show the Retry button. */
  readonly retryable = input(true);
  readonly retry = output();
}
