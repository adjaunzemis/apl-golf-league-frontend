import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';

import { TournamentStandings } from 'src/app/shared/tournament.model';
import { clickRowLink, compactTable } from 'src/app/shared/compact-table/compact-table';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { golferRows, LeaderboardRow, ScoreKind, teamRows } from '../tournament-home';

export type LeaderboardView = 'teams' | 'golfers';

let nextId = 0;

/**
 * A tournament's leaderboard (#398): teams or golfers, by gross or net. A row opens its team's
 * scorecard (`?team=<id>` on the tournament page), on a phone in its Scorecard tab; the picked
 * team's row is highlighted.
 */
@Component({
  selector: 'app-tournament-leaderboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  imports: [
    FormsModule,
    RouterLink,
    SelectButton,
    TableModule,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  template: `
    <div class="flex flex-wrap items-center gap-2 px-4 pb-2">
      <span class="sr-only" [id]="ids.view">Show</span>
      <p-selectbutton
        [options]="views"
        optionLabel="label"
        optionValue="value"
        [allowEmpty]="false"
        [ariaLabelledBy]="ids.view"
        [ngModel]="view()"
        (ngModelChange)="view.set($event)"
      />
      <span class="sr-only" [id]="ids.kind">Rank by</span>
      <p-selectbutton
        class="ml-auto"
        [options]="kinds"
        optionLabel="label"
        optionValue="value"
        [allowEmpty]="false"
        [ariaLabelledBy]="ids.kind"
        [ngModel]="kind()"
        (ngModelChange)="kind.set($event)"
      />
    </div>

    @if (rows(); as rows) {
      <p-table [dt]="compactTable" [value]="rows" [dataKey]="'id'" stripedRows>
        <ng-template #header>
          <tr class="sticky top-0 z-1">
            <th class="w-12 text-left text-[0.8125rem] font-medium">
              <span aria-hidden="true">Pos</span><span class="sr-only">Position</span>
            </th>
            <th class="text-left text-[0.8125rem] font-medium">
              {{ view() === 'teams' ? 'Team' : 'Golfer' }}
            </th>
            @if (view() === 'golfers') {
              <th class="max-@sm:hidden text-right text-[0.8125rem] font-medium">
                <span aria-hidden="true">Hcp</span><span class="sr-only">Playing handicap</span>
              </th>
            }
            <th
              class="text-right text-[0.8125rem] font-medium"
              [class.font-semibold]="kind() === 'gross'"
            >
              Gross
            </th>
            <th
              class="text-right text-[0.8125rem] font-medium"
              [class.font-semibold]="kind() === 'net'"
            >
              Net
            </th>
          </tr>
        </ng-template>
        <ng-template #body let-row>
          <tr
            class="pointer-coarse:h-11"
            [class]="rowClass(row)"
            [attr.aria-current]="isPicked(row) || null"
            (click)="clickRowLink($event)"
          >
            <td class="tabular-nums">{{ row.position }}</td>
            <td>
              @if (row.teamId !== undefined) {
                <a
                  data-row-link
                  class="hover:underline"
                  [routerLink]="[]"
                  [queryParams]="{ team: row.teamId, tab: 'scorecard' }"
                  queryParamsHandling="merge"
                  [replaceUrl]="true"
                  [attr.aria-label]="label(row)"
                  >{{ row.name }}</a
                >
              } @else {
                {{ row.name }}
              }
              @if (row.teamName) {
                <div class="text-sm text-muted-color">{{ row.teamName }}</div>
              }
            </td>
            @if (view() === 'golfers') {
              <td class="max-@sm:hidden text-right tabular-nums">{{ row.handicap }}</td>
            }
            <td class="text-right tabular-nums" [class.font-semibold]="kind() === 'gross'">
              {{ row.gross }}
            </td>
            <td class="text-right tabular-nums" [class.font-semibold]="kind() === 'net'">
              {{ row.net }}
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td [attr.colspan]="view() === 'golfers' ? 5 : 4" class="text-muted-color">
              No scores posted yet
            </td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (error()) {
      <app-section-error message="Couldn't load the leaderboard" (retry)="retry.emit()" />
    } @else {
      <app-table-skeleton
        class="block px-4 pb-3"
        [rows]="8"
        [cols]="4"
        label="Loading the leaderboard"
      />
    }
  `,
})
export class TournamentLeaderboardComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly standings = input<TournamentStandings>();
  /** The team each golfer played for, to open their team's scorecard from the golfers view. */
  readonly teamOf = input<ReadonlyMap<number, { id: number; name: string }>>(new Map());
  /** The team whose scorecard is showing. */
  readonly teamId = input<number>();

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  private readonly id = nextId++;
  protected readonly ids = {
    view: `leaderboard-view-${this.id}`,
    kind: `leaderboard-kind-${this.id}`,
  };

  readonly view = signal<LeaderboardView>('teams');
  readonly views: { label: string; value: LeaderboardView }[] = [
    { label: 'Teams', value: 'teams' },
    { label: 'Golfers', value: 'golfers' },
  ];
  readonly kind = signal<ScoreKind>('gross');
  readonly kinds: { label: string; value: ScoreKind }[] = [
    { label: 'Gross', value: 'gross' },
    { label: 'Net', value: 'net' },
  ];

  readonly rows = computed<LeaderboardRow[] | undefined>(() => {
    const standings = this.standings();
    if (!standings) {
      return undefined;
    }
    return this.view() === 'teams'
      ? teamRows(standings, this.kind())
      : golferRows(standings, this.kind(), this.teamOf());
  });

  protected isPicked(row: LeaderboardRow): boolean {
    return row.teamId !== undefined && row.teamId === this.teamId();
  }

  protected rowClass(row: LeaderboardRow): string {
    if (row.teamId === undefined) {
      return '';
    }
    return this.isPicked(row) ? 'cursor-pointer bg-highlight' : 'cursor-pointer hover:bg-emphasis';
  }

  protected label(row: LeaderboardRow): string {
    const scorecard = row.teamName ? `${row.teamName} scorecard` : 'scorecard';
    return `${row.name}, position ${row.position}: ${scorecard}`;
  }
}
