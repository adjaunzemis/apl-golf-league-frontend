import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';

import { DashboardComponent } from './dashboard.component';

let nextId = 0;

/**
 * A titled card in an `app-dashboard`. Controls go in `panelActions`; everything else is the body.
 * The panel is a container, so its content can adapt to the panel's width with `@md:` and similar.
 *
 * ```html
 * <app-panel title="Standings" section="standings" fill>
 *   <p-button panelActions label="Substitutes" />
 *   <p-table ... />
 * </app-panel>
 * ```
 */
@Component({
  selector: 'app-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    '[attr.aria-labelledby]': 'headingId',
    '[class]': 'hostClass()',
  },
  template: `
    <div class="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2">
      <h2 class="text-lg font-semibold" [id]="headingId">{{ title() }}</h2>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <ng-content select="[panelActions]" />
      </div>
    </div>
    <div [class]="bodyClass()" [attr.tabindex]="fill() ? 0 : null">
      <ng-content />
    </div>
  `,
  // The scrolling body's focus ring is drawn over the whole panel: an outline on the body itself
  // is clipped by the rounded corners and hidden under positioned content like p-table
  styles: `
    :host {
      position: relative;
    }
    .panel-body:focus-visible {
      outline: none;
    }
    :host(:has(> .panel-body:focus-visible))::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 1;
      border-radius: inherit;
      outline: 2px solid var(--p-primary-color);
      outline-offset: -2px;
      pointer-events: none;
    }
  `,
})
export class PanelComponent {
  readonly title = input.required<string>();
  /** The dashboard tab this panel belongs to on a phone; without one it always shows. */
  readonly section = input<string>();
  /** From `lg` up, take the column's leftover height and scroll the body inside it. */
  readonly fill = input(false, { transform: booleanAttribute });

  private readonly dashboard = inject(DashboardComponent, { optional: true });

  protected readonly headingId = `app-panel-${nextId++}`;

  protected readonly hostClass = computed(() =>
    [
      '@container flex min-w-0 flex-col overflow-hidden rounded-xl shadow-sm',
      'bg-surface-0 text-color dark:bg-surface-900',
      this.fill() ? 'lg:min-h-48 lg:flex-1' : 'shrink-0',
      // CSS, not removal: from lg up every panel shows, whatever the tab
      this.dashboard?.isActive(this.section()) === false ? 'max-lg:hidden' : '',
    ].join(' '),
  );

  protected readonly bodyClass = computed(() =>
    this.fill()
      ? 'panel-body min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto'
      : 'panel-body min-w-0',
  );
}
