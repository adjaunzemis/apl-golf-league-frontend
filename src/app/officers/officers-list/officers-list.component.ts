import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { Skeleton } from 'primeng/skeleton';

import { OfficersService } from '../officers.service';
import { Committee } from 'src/app/shared/officer.model';
import { Season } from 'src/app/shared/season.model';
import { emailList } from 'src/app/shared/email-list';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

/**
 * The season's league officers, with their roles and email links (#392). The container shows the
 * heading and the Email all link, from `title()` and `emailAll()`:
 *
 * ```html
 * <app-panel [title]="officers.title()">
 *   @if (officers.emailAll(); as emailAll) {
 *     <a panelActions [href]="'mailto:' + emailAll">Email all</a>
 *   }
 *   <app-officers-list #officers [season]="season()" />
 * </app-panel>
 * ```
 */
@Component({
  selector: 'app-officers-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Skeleton, SectionErrorComponent],
  host: { class: 'block' },
  template: `
    @if (error()) {
      <app-section-error message="Couldn't load officers" (retry)="officerList.retry()" />
    } @else if (officers(); as officers) {
      <ul class="pb-2">
        @for (officer of officers; track officer.id ?? officer.name + officer.role) {
          <li class="flex items-center gap-4 border-t border-surface px-4 py-2">
            <div class="flex-1">
              <div class="font-medium">{{ officer.name }}</div>
              <div class="text-sm text-muted-color">{{ officer.role }}</div>
            </div>
            @if (officer.email) {
              <a
                class="text-sm text-primary hover:underline"
                [href]="'mailto:' + officer.email.toLowerCase()"
                [attr.aria-label]="'Email ' + officer.name"
              >
                Email
              </a>
            }
          </li>
        } @empty {
          <li class="px-4 py-3 text-sm text-muted-color">No officers for this season yet.</li>
        }
      </ul>
    } @else {
      <div
        class="flex flex-col gap-3 px-4 pb-4"
        role="status"
        aria-busy="true"
        aria-label="Loading officers"
      >
        @for (row of [1, 2, 3, 4]; track row) {
          <p-skeleton height="2.5rem" />
        }
      </div>
    }
  `,
})
export class OfficersListComponent {
  private readonly officersService = inject(OfficersService);

  /** The season to show; `undefined` while the season list loads. */
  readonly season = input<Season>();

  protected readonly officerList = this.officersService.officers;
  protected readonly error = computed(() => this.officerList.error());

  /** The season's league officers; `undefined` until they've loaded. */
  readonly officers = computed(() => {
    const year = this.season()?.year;
    const officers = this.officerList.value();
    // The list is shared: ignore one loaded for another season (e.g. on season setup)
    if (year === undefined || !officers || officers.some((officer) => officer.year !== year)) {
      return undefined;
    }
    return officers.filter((officer) => officer.committee === Committee.LEAGUE);
  });

  /** The heading: "2026 officers". */
  readonly title = computed(() => {
    const year = this.season()?.year;
    return year ? `${year} officers` : 'Officers';
  });

  /** Every officer's address, for one `mailto:` link; empty while loading or with none. */
  readonly emailAll = computed(() =>
    emailList((this.officers() ?? []).map((officer) => officer.email)),
  );

  constructor() {
    effect(() => {
      const year = this.season()?.year;
      if (year !== undefined) {
        untracked(() => this.officersService.ensureOfficersList(year));
      }
    });
  }
}
