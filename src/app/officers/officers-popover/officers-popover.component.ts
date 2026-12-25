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
import { PopoverButtonComponent } from 'src/app/shared/popover-button/popover-button.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

/**
 * The header's Officers button (#392): the season's league officers, with their roles and email
 * links, in a popover. On a phone, pages show the officers in their Rules tab instead (#396).
 */
@Component({
  selector: 'app-officers-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopoverButtonComponent, Skeleton, SectionErrorComponent],
  template: `
    <app-popover-button label="Officers" [popoverLabel]="title()">
      <div class="flex items-center gap-3 px-4 pt-3 pb-2">
        <h2 class="text-lg font-semibold">{{ title() }}</h2>
        @if (emailAll(); as emailAll) {
          <a class="ml-auto text-sm text-primary hover:underline" [href]="'mailto:' + emailAll">
            Email all
          </a>
        }
      </div>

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
    </app-popover-button>
  `,
})
export class OfficersPopoverComponent {
  private readonly officersService = inject(OfficersService);

  /** The season to show; `undefined` while the season list loads. */
  readonly season = input<Season>();

  protected readonly officerList = this.officersService.officers;
  protected readonly error = computed(() => this.officerList.error());

  /** The season's league officers; `undefined` until they've loaded. */
  protected readonly officers = computed(() => {
    const year = this.season()?.year;
    const officers = this.officerList.value();
    // The list is shared: ignore one loaded for another season (e.g. on season setup)
    if (year === undefined || !officers || officers.some((officer) => officer.year !== year)) {
      return undefined;
    }
    return officers.filter((officer) => officer.committee === Committee.LEAGUE);
  });

  protected readonly title = computed(() => {
    const year = this.season()?.year;
    return year ? `${year} officers` : 'Officers';
  });

  protected readonly emailAll = computed(() =>
    emailList((this.officers() ?? []).map((officer) => officer.email)),
  );

  constructor() {
    effect(() => {
      const year = this.season()?.year;
      if (year !== undefined) {
        untracked(() => this.officersService.getOfficersList(year));
      }
    });
  }
}
