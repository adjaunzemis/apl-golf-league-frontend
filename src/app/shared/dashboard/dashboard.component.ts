import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TabsModule } from 'primeng/tabs';

/** A phone tab; panels with the same `section` show when it's selected. */
export interface DashboardTab {
  value: string;
  label: string;
}

/**
 * Page layout for the homepages (#390). From the `lg` breakpoint up it fills the window: columns
 * sit side by side, and panels marked `fill` share the leftover height and scroll inside. In a
 * short window (or at high zoom) it keeps a minimum height and the page scrolls instead.
 *
 * Below `lg` it is a normal page with one tab per section. The selected tab is the `tab` query
 * parameter, so links and the back button work. A page that loads data from the route's query
 * parameters must reload only when its own parameters change, not on every tab.
 *
 * ```html
 * <app-dashboard [tabs]="tabs">
 *   <app-page-header title="Monday Flight 2026" [logo]="info.logo_url">...</app-page-header>
 *   <app-dashboard-column [weight]="7">
 *     <app-panel title="Matches" section="matches">...</app-panel>
 *     <app-panel title="Golfer stats" section="stats" fill>...</app-panel>
 *   </app-dashboard-column>
 *   <app-dashboard-column [weight]="5">...</app-dashboard-column>
 * </app-dashboard>
 * ```
 */
@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TabsModule],
  host: {
    class: 'flex flex-col gap-3 p-3 lg:h-[calc(100dvh-var(--app-header-height))] lg:min-h-150',
  },
  template: `
    <ng-content select="app-page-header" />

    @if (tabs().length > 0) {
      <p-tabs
        class="lg:hidden"
        [value]="activeTab()"
        [scrollable]="true"
        (valueChange)="selectTab($event)"
      >
        <p-tablist>
          @for (tab of tabs(); track tab.value) {
            <p-tab class="flex-1 px-3 py-3" [value]="tab.value">{{ tab.label }}</p-tab>
          }
        </p-tablist>
      </p-tabs>
    }

    <div class="flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:flex-row">
      <ng-content />
    </div>
  `,
})
export class DashboardComponent {
  /** Phone tabs, in order; the first is the default. With none, every panel shows. */
  readonly tabs = input<DashboardTab[]>([]);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly params = toSignal(this.route.queryParams);

  /** The tab in the URL, or the first one if it's missing or unknown. */
  readonly activeTab = computed(() => {
    const tabs = this.tabs();
    const requested: unknown = this.params()?.['tab'];
    return (tabs.find((tab) => tab.value === requested) ?? tabs[0])?.value;
  });

  /** Whether a panel of this section shows on a phone. A panel without a section always does. */
  isActive(section: string | undefined): boolean {
    return !section || this.tabs().length === 0 || section === this.activeTab();
  }

  selectTab(tab: string | number | undefined): void {
    if (tab === undefined || tab === this.activeTab()) {
      return;
    }
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
    });
  }
}
