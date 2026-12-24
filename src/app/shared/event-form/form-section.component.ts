import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  effect,
  input,
  signal,
  untracked,
} from '@angular/core';

let nextId = 0;

/**
 * A group of form fields in a card (#415). On a laptop every section is open. On a phone each
 * one collapses to its title and a summary of what's in it, and opens when it has errors to show.
 */
@Component({
  selector: 'app-form-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'group',
    '[attr.aria-labelledby]': 'headingId',
    class: 'block rounded-xl bg-surface-0 text-color shadow-sm dark:bg-surface-900',
  },
  template: `
    <h2 class="px-4 pt-3 pb-2 text-lg font-semibold max-lg:hidden" [id]="headingId">
      {{ title() }}
    </h2>
    <button
      type="button"
      class="flex w-full items-center gap-3 px-4 py-3 text-left lg:hidden"
      [attr.aria-expanded]="isOpen()"
      [attr.aria-controls]="bodyId"
      (click)="open.set(!isOpen())"
    >
      <span class="min-w-0 flex-1">
        <span class="block text-lg font-semibold">{{ title() }}</span>
        @if (!isOpen() && summary()) {
          <span
            class="block truncate text-sm"
            [class]="invalid() ? 'text-red-600 dark:text-red-400' : 'text-muted-color'"
          >
            {{ summary() }}
          </span>
        }
      </span>
      <i
        class="pi text-sm"
        [class]="isOpen() ? 'pi-chevron-up' : 'pi-chevron-down'"
        aria-hidden="true"
      ></i>
    </button>
    <div class="px-4 pb-4" [id]="bodyId" [class.max-lg:hidden]="!isOpen()">
      <ng-content />
    </div>
  `,
})
export class FormSectionComponent {
  readonly title = input.required<string>();
  /** What the section holds, for a collapsed section on a phone. */
  readonly summary = input<string>();
  /** The section has errors to show: its summary turns red, and `reveal` opens it. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Open it if it's invalid, e.g. once Save has been pressed. */
  readonly reveal = input(false, { transform: booleanAttribute });
  /** Open on a phone to start with. */
  readonly startOpen = input(false, { transform: booleanAttribute });

  protected readonly open = signal<boolean | undefined>(undefined);
  protected readonly isOpen = computed(() => this.open() ?? this.startOpen());

  constructor() {
    // Opens once when it has errors to show; the golfer can still close it again
    effect(() => {
      if (this.reveal() && this.invalid()) {
        untracked(() => this.open.set(true));
      }
    });
  }

  protected readonly headingId = `app-form-section-${nextId}`;
  protected readonly bodyId = `app-form-section-body-${nextId++}`;
}
