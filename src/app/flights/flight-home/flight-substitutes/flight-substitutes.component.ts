import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { FlightGolfer } from 'src/app/shared/flight.model';
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { emailList } from 'src/app/shared/email-list';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

/**
 * A flight's substitutes (#393), for its Substitutes drawer: name, division and handicap, with
 * "Email all" when anyone has an address (#400).
 */
@Component({
  selector: 'app-flight-substitutes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    RouterLink,
    ButtonDirective,
    ButtonIcon,
    ButtonLabel,
    TableModule,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  template: `
    @if (substitutes(); as substitutes) {
      @if (email(); as email) {
        <div class="flex justify-end pb-2">
          <a pButton class="m-0" [href]="'mailto:' + email">
            <i pButtonIcon class="pi pi-send"></i>
            <span pButtonLabel>Email all</span>
          </a>
        </div>
      }
      <p-table [dt]="compactTable" [value]="substitutes" stripedRows>
        <ng-template #header>
          <tr>
            <th class="text-left text-[0.8125rem] font-medium">Golfer</th>
            <th class="text-left text-[0.8125rem] font-medium">Division</th>
            <th class="text-right text-[0.8125rem] font-medium">
              <span aria-hidden="true">Hcp</span><span class="sr-only">Handicap index</span>
            </th>
          </tr>
        </ng-template>
        <ng-template #body let-golfer>
          <tr class="pointer-coarse:h-11">
            <td>
              <a
                class="text-primary hover:underline"
                routerLink="/golfer"
                [queryParams]="{ id: golfer.golfer_id }"
                >{{ golfer.name }}</a
              >
            </td>
            <td>{{ golfer.division }}</td>
            <td class="text-right tabular-nums">
              {{
                golfer.handicap_index !== undefined && golfer.handicap_index !== null
                  ? (golfer.handicap_index | number: '1.1-1')
                  : '--'
              }}
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td colspan="3" class="py-4 text-center text-muted-color">No substitutes yet</td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (error()) {
      <app-section-error message="Couldn't load substitutes" (retry)="retry.emit()" />
    } @else {
      <app-table-skeleton [rows]="4" [cols]="3" label="Loading substitutes" />
    }
  `,
})
export class FlightSubstitutesComponent {
  /** `undefined` while loading. */
  readonly substitutes = input<FlightGolfer[]>();
  readonly error = input(false);
  readonly retry = output();

  protected readonly compactTable = compactTable;

  readonly email = computed(() => emailList((this.substitutes() ?? []).map((g) => g.email)));
}
