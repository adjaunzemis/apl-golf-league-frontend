import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AccordionModule } from 'primeng/accordion';
import { ButtonDirective, ButtonLabel } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { SelectButton } from 'primeng/selectbutton';

import { RulesSectionComponent } from './rules-section.component';
import {
  PARTICIPATION_AGREEMENT,
  RULES_GROUPS,
  RULES_SECTIONS,
  RULES_UPDATED,
  RulesGroup,
  rulesSection,
} from './rules';

/**
 * The rules and bylaws in a dialog (#392), open while the URL has `?rules=<section id>`, on any
 * page: `<a routerLink="." [queryParams]="{ rules: 'league-wide-rules' }">`. A list of sections
 * sits beside the text on a laptop; on a phone it's full screen, with the sections as an
 * accordion. Closing it takes `rules` off the URL, and Back closes it too.
 */
@Component({
  selector: 'app-rules-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    AccordionModule,
    ButtonDirective,
    ButtonLabel,
    Dialog,
    SelectButton,
    RulesSectionComponent,
  ],
  template: `
    <p-dialog
      [visible]="open()"
      (visibleChange)="$event || close()"
      [modal]="true"
      [dismissableMask]="true"
      [draggable]="false"
      [resizable]="false"
      [blockScroll]="true"
      styleClass="h-[min(46rem,90dvh)] w-[min(64rem,95vw)] max-md:h-dvh max-md:max-h-dvh max-md:w-screen max-md:max-w-none max-md:rounded-none"
      contentStyleClass="flex min-h-0 flex-1 flex-col p-0"
      (onHide)="restoreFocus()"
    >
      <ng-template #header let-labelId="ariaLabelledBy">
        <div class="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1">
          <h2 class="text-xl font-semibold" [id]="labelId">Rules and bylaws</h2>
          <span class="text-sm text-muted-color">Last updated {{ updated }}</span>
          <a pButton class="m-0 md:ml-auto" [href]="agreement">
            <span pButtonLabel>Participation agreement</span>
          </a>
        </div>
      </ng-template>

      <div class="flex min-h-0 flex-1 border-t border-surface max-md:flex-col">
        <nav
          class="flex shrink-0 flex-col gap-3 border-surface p-4 md:w-64 md:overflow-y-auto md:border-r"
          aria-label="Rules and bylaws sections"
        >
          <p-selectbutton
            class="mx-0 self-start"
            [options]="groups"
            optionLabel="label"
            optionValue="value"
            [allowEmpty]="false"
            ariaLabelledBy="rules-groups-label"
            [ngModel]="current().group"
            (ngModelChange)="selectGroup($event)"
          />
          <span id="rules-groups-label" class="sr-only">Show</span>
          <ul class="hidden flex-col gap-1 md:flex">
            @for (section of sections(); track section.id) {
              <li>
                <a
                  class="block rounded-md px-3 py-2 text-sm hover:bg-emphasis"
                  [class.bg-highlight]="section.id === current().id"
                  [class.font-semibold]="section.id === current().id"
                  routerLink="."
                  [queryParams]="{ rules: section.id }"
                  queryParamsHandling="merge"
                  [replaceUrl]="true"
                  [attr.aria-current]="section.id === current().id ? 'location' : null"
                >
                  {{ section.title }}
                </a>
              </li>
            }
          </ul>
        </nav>

        <!-- Laptop: the chosen section -->
        <article
          class="hidden min-w-0 flex-1 overflow-y-auto px-6 py-4 md:block"
          tabindex="0"
          aria-labelledby="rules-section-title"
        >
          <h3 id="rules-section-title" class="mb-2 text-lg font-semibold">
            {{ current().title }}
          </h3>
          <app-rules-section [section]="current().id" />
        </article>

        <!-- Phone: every section of the group, the chosen one open -->
        <div class="min-h-0 flex-1 overflow-y-auto md:hidden">
          <p-accordion [value]="current().id" (valueChange)="select($event)">
            @for (section of sections(); track section.id) {
              <p-accordion-panel [value]="section.id">
                <p-accordion-header class="px-4 py-3">{{ section.title }}</p-accordion-header>
                <p-accordion-content>
                  <app-rules-section [section]="section.id" />
                </p-accordion-content>
              </p-accordion-panel>
            }
          </p-accordion>
        </div>
      </div>
    </p-dialog>
  `,
})
export class RulesDialogComponent {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);

  protected readonly groups = RULES_GROUPS;
  protected readonly updated = RULES_UPDATED;
  protected readonly agreement = PARTICIPATION_AGREEMENT;

  private readonly param = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('rules'))),
  );

  protected readonly open = computed(() => this.param() != null);
  /** The section in the URL, or the first one for an unknown or empty `?rules=`. */
  protected readonly current = computed(() => rulesSection(this.param()));
  protected readonly sections = computed(() =>
    RULES_SECTIONS.filter((section) => section.group === this.current().group),
  );

  /** What had focus when the dialog opened (usually the link that opened it), to return to. */
  private opener: HTMLElement | null = null;

  constructor() {
    effect(() => {
      if (this.open()) {
        const active = document.activeElement;
        this.opener = active instanceof HTMLElement && active !== document.body ? active : null;
      }
    });
  }

  protected select(id: unknown): void {
    if (typeof id === 'string' && id !== this.current().id) {
      this.navigate(id);
    }
  }

  protected selectGroup(group: RulesGroup): void {
    const first = RULES_SECTIONS.find((section) => section.group === group);
    if (first && group !== this.current().group) {
      this.navigate(first.id);
    }
  }

  protected close(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { rules: null },
      queryParamsHandling: 'merge',
    });
  }

  protected restoreFocus(): void {
    const opener = this.opener;
    this.opener = null;
    if (opener?.isConnected) {
      afterNextRender(() => opener.focus(), { injector: this.injector });
    }
  }

  private navigate(id: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { rules: id },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
