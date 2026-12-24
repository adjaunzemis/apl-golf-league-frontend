import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A column of panels in an `app-dashboard`. Below `lg` the column disappears from the layout
 * (`display: contents`), so its panels stack with the other columns' panels.
 */
@Component({
  selector: 'app-dashboard-column',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'contents lg:flex lg:min-h-0 lg:min-w-0 lg:basis-0 lg:flex-col lg:gap-3 lg:overflow-y-auto',
    '[style.flex-grow]': 'weight()',
  },
  template: `<ng-content />`,
})
export class DashboardColumnComponent {
  /** Share of the page's width, relative to the other columns. */
  readonly weight = input(1);
}
