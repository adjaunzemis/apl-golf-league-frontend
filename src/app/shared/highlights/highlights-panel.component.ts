import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { ButtonDirective, ButtonLabel } from 'primeng/button';
import { Drawer } from 'primeng/drawer';

import { HighlightsService } from 'src/app/highlights/highlights.service';
import { PanelComponent } from '../dashboard/panel.component';
import { HighlightQuery, HighlightScope } from '../highlight.model';
import { HighlightContext } from './highlight-text';
import { HighlightsListComponent } from './highlights-list.component';
import { HighlightsManageComponent } from './highlights-manage.component';

/**
 * A dashboard's Highlights panel (#479): the newest few, "See all" in a drawer, and for officers
 * a dialog to add kudos and hide highlights. It loads the highlights matching `query` whenever
 * that changes; until the page knows what to ask for, `query` is `undefined`.
 *
 * ```html
 * <app-highlights-panel section="standings" context="flight" [query]="{ flight_id: id }" />
 * ```
 */
@Component({
  selector: 'app-highlights-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ButtonDirective,
    ButtonLabel,
    Drawer,
    PanelComponent,
    HighlightsListComponent,
    HighlightsManageComponent,
  ],
  // The panel is the column's child, as if this element weren't there
  host: { class: 'contents' },
  template: `
    @if (show()) {
      <app-panel title="Highlights" [section]="section()">
        <ng-container panelActions>
          @if (canEdit()) {
            <button pButton type="button" class="m-0" (click)="manageOpen.set(true)">
              <span pButtonLabel>Manage</span>
            </button>
          }
          @if (hasMore()) {
            <button pButton type="button" class="m-0" (click)="allOpen.set(true)">
              <span pButtonLabel>See all</span>
            </button>
          }
        </ng-container>
        <app-highlights-list
          [highlights]="highlights.value()"
          [error]="highlights.error()"
          [context]="context()"
          [limit]="limit()"
          (retry)="highlights.retry()"
        />

        <!--
        The drawer and dialog sit inside the panel, so their hosts don't add to the column's gaps,
        and go to the body, out of the panel's container (which traps fixed positioning)
      -->
        <p-drawer
          appendTo="body"
          [visible]="allOpen()"
          (visibleChange)="allOpen.set($event)"
          position="right"
          styleClass="w-full md:w-[32rem]"
          header="Highlights"
          ariaCloseLabel="Close highlights"
        >
          <app-highlights-list [highlights]="highlights.value()" [context]="context()" />
        </p-drawer>
        @if (canEdit()) {
          <app-highlights-manage
            [(visible)]="manageOpen"
            [highlights]="highlights.value()"
            [scope]="scope()"
            [context]="context()"
          />
        }
      </app-panel>
    }
  `,
})
export class HighlightsPanelComponent {
  private readonly highlightsService = inject(HighlightsService);

  /** Which highlights: this page's flight, golfer, team or season. */
  readonly query = input<HighlightQuery>();
  /** What an officer's new highlight is about. */
  readonly scope = input<HighlightScope>();
  readonly context = input.required<HighlightContext>();
  /** The dashboard tab it's on, on a phone. */
  readonly section = input<string>();
  /** Whether the user may add and hide this page's highlights; they also see hidden ones. */
  readonly canEdit = input(false);
  /** How many the panel shows; the rest are under "See all". */
  readonly limit = input(3);
  /**
   * Leave the panel out once it's known there are none, on a page where most have none (a
   * golfer's). Officers still see it, to add one.
   */
  readonly hideWhenEmpty = input(false, { transform: booleanAttribute });

  protected readonly highlights = this.highlightsService.highlights;
  protected readonly allOpen = signal(false);
  protected readonly manageOpen = signal(false);

  protected readonly show = computed(
    () =>
      !this.hideWhenEmpty() ||
      this.canEdit() ||
      this.highlights.value()?.some((h) => !h.hidden) !== false,
  );

  protected readonly hasMore = computed(
    () => (this.highlights.value() ?? []).filter((h) => !h.hidden).length > this.limit(),
  );

  /** The request, as text, so an equal query from a new object doesn't reload. */
  private readonly request = computed(() => {
    const query = this.query();
    return query ? JSON.stringify({ ...query, include_hidden: this.canEdit() || undefined }) : '';
  });

  constructor() {
    effect(() => {
      const request = this.request();
      if (request) {
        untracked(() => this.highlightsService.getHighlights(JSON.parse(request)));
      }
    });
  }
}
