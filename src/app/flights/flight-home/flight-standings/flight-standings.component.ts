import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { Tooltip } from 'primeng/tooltip';

import { FlightStandings } from 'src/app/shared/flight.model';
import { clickRowLink, compactTable } from 'src/app/shared/compact-table/compact-table';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

/** A flight's standings (#393): each team name links to its page, and the row clicks it too. */
@Component({
  selector: 'app-flight-standings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  imports: [
    DecimalPipe,
    RouterLink,
    TableModule,
    Tooltip,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  template: `
    @if (teams(); as teams) {
      <p-table
        [dt]="compactTable"
        [value]="teams"
        dataKey="team_id"
        sortField="avg_points"
        [sortOrder]="-1"
        stripedRows
      >
        <ng-template #header>
          <tr class="sticky top-0 z-1">
            <th class="text-left text-[0.8125rem] font-medium" pSortableColumn="position">
              <span aria-hidden="true">Pos</span><span class="sr-only">Position</span>
              <p-sorticon class="ml-1" field="position" />
            </th>
            <th class="text-left text-[0.8125rem] font-medium" pSortableColumn="team_name">
              Team <p-sorticon class="ml-1" field="team_name" />
            </th>
            <th
              class="text-right text-[0.8125rem] font-medium"
              pSortableColumn="points_won"
              pTooltip="Points won"
              tooltipEvent="both"
              tooltipPosition="top"
            >
              <span aria-hidden="true">Pts</span><span class="sr-only">Points won</span>
              <p-sorticon class="ml-1" field="points_won" />
            </th>
            <th
              class="text-right text-[0.8125rem] font-medium"
              pSortableColumn="matches_played"
              pTooltip="Matches played"
              tooltipEvent="both"
              tooltipPosition="top"
            >
              <span aria-hidden="true">Mat</span><span class="sr-only">Matches played</span>
              <p-sorticon class="ml-1" field="matches_played" />
            </th>
            <th
              class="text-right text-[0.8125rem] font-medium"
              pSortableColumn="avg_points"
              pTooltip="Average points per match"
              tooltipEvent="both"
              tooltipPosition="top"
            >
              <span aria-hidden="true">Avg</span>
              <span class="sr-only">Average points per match</span>
              <p-sorticon class="ml-1" field="avg_points" />
            </th>
          </tr>
        </ng-template>
        <ng-template #body let-team>
          <tr
            class="cursor-pointer hover:bg-emphasis pointer-coarse:h-11"
            (click)="clickRowLink($event)"
          >
            <td class="tabular-nums">{{ team.position }}</td>
            <td>
              <a
                data-row-link
                class="text-primary hover:underline"
                routerLink="/flight-team"
                [queryParams]="{ id: team.team_id }"
                >{{ team.team_name }}</a
              >
            </td>
            <td class="text-right tabular-nums">{{ team.points_won }}</td>
            <td class="text-right tabular-nums">{{ team.matches_played }}</td>
            <td class="text-right font-semibold tabular-nums">
              {{ team.avg_points | number: '1.2-2' }}
            </td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (error()) {
      <app-section-error message="Couldn't load standings" (retry)="retry.emit()" />
    } @else {
      <app-table-skeleton class="block px-4 pb-3" [rows]="6" [cols]="4" label="Loading standings" />
    }
  `,
})
export class FlightStandingsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly standings = input<FlightStandings>();

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  /** A copy, since p-table sorts in place and the service's array is shared. */
  readonly teams = computed(() => {
    const teams = this.standings()?.teams;
    return teams ? [...teams] : undefined;
  });
}
