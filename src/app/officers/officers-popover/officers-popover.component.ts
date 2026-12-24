import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { Season } from 'src/app/shared/season.model';
import { OfficersListComponent } from '../officers-list/officers-list.component';
import { PopoverButtonComponent } from 'src/app/shared/popover-button/popover-button.component';

/**
 * The header's Officers button (#392): the season's league officers in a popover. On a phone,
 * league home shows the same list in its Rules tab instead (#396).
 */
@Component({
  selector: 'app-officers-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PopoverButtonComponent, OfficersListComponent],
  template: `
    <app-popover-button label="Officers" [popoverLabel]="list.title()">
      <div class="flex items-center gap-3 px-4 pt-3 pb-2">
        <h2 class="text-lg font-semibold">{{ list.title() }}</h2>
        @if (list.emailAll(); as emailAll) {
          <a class="ml-auto text-sm text-primary hover:underline" [href]="'mailto:' + emailAll">
            Email all
          </a>
        }
      </div>
      <app-officers-list #list [season]="season()" />
    </app-popover-button>
  `,
})
export class OfficersPopoverComponent {
  /** The season to show; `undefined` while the season list loads. */
  readonly season = input<Season>();
}
