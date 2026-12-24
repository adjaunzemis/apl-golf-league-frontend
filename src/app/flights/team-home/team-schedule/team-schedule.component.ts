import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
  output,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { clickRowLink, compactTable } from 'src/app/shared/compact-table/compact-table';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import {
  currentWeek,
  scoreText,
  teamSeason,
  TeamWeek,
  weekStart,
} from '../../flight-home/flight-home';

export type MatchResult = 'W' | 'L' | 'T';

interface ScheduleRow extends TeamWeek {
  date: string;
  result?: MatchResult;
  resultName?: string;
  severity?: 'success' | 'secondary' | 'info';
  scoreText?: string;
}

/** Win, loss or tie, from the team's side; undefined until played. */
export function matchResult(score: [number, number] | null): MatchResult | undefined {
  if (!score) return undefined;
  return score[0] > score[1] ? 'W' : score[0] < score[1] ? 'L' : 'T';
}

const RESULT_NAMES: Record<MatchResult, string> = { W: 'Won', L: 'Lost', T: 'Tied' };
const RESULT_SEVERITY: Record<MatchResult, 'success' | 'secondary' | 'info'> = {
  W: 'success',
  L: 'secondary',
  T: 'info',
};

/**
 * A team's whole season (#394): week, date, opponent, result and score. A played row opens its
 * scorecard (the score is the real link); unplayed rows do nothing, and the current week is
 * highlighted.
 */
@Component({
  selector: 'app-team-schedule',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TableModule, Tag, TableSkeletonComponent, SectionErrorComponent],
  host: { class: '@container block' },
  template: `
    @if (rows(); as rows) {
      <p-table [dt]="compactTable" [value]="rows" dataKey="week">
        <ng-template #header>
          <tr class="sticky top-0 z-1 text-[0.8125rem] font-medium">
            <th class="w-10 text-right">
              <span aria-hidden="true">Wk</span><span class="sr-only">Week</span>
            </th>
            <th class="hidden @sm:table-cell">Date</th>
            <th>Opponent</th>
            <th class="text-center">Result</th>
            <th class="text-right">Score</th>
            <th class="w-6"><span class="sr-only">Open</span></th>
          </tr>
        </ng-template>
        <ng-template #body let-row>
          <tr
            [class.cursor-pointer]="!!row.result"
            [class.hover:bg-emphasis]="!!row.result"
            [class.bg-highlight]="row.week === thisWeek() || row.match?.match_id === openMatchId()"
            class="pointer-coarse:h-11"
            (click)="row.result && clickRowLink($event)"
          >
            <td class="text-right tabular-nums">
              {{ row.week }}
              <div class="text-xs text-muted-color @sm:hidden">{{ row.date }}</div>
            </td>
            <td class="hidden whitespace-nowrap @sm:table-cell">{{ row.date }}</td>
            <td>
              @if (row.opponent) {
                {{ row.home ? '' : 'at ' }}{{ row.opponent }}
              } @else {
                <span class="text-muted-color">Bye</span>
              }
            </td>
            <td class="text-center">
              @if (row.result) {
                <p-tag
                  [value]="row.result"
                  [severity]="row.severity"
                  [attr.aria-label]="row.resultName"
                />
              }
            </td>
            <td class="text-right whitespace-nowrap tabular-nums">
              @if (row.result) {
                <a
                  data-row-link
                  class="text-color hover:underline"
                  routerLink="."
                  [queryParams]="{ match: row.match.match_id }"
                  queryParamsHandling="merge"
                  [attr.aria-label]="
                    'Scorecard: week ' + row.week + ', ' + row.resultName + ' ' + row.scoreText
                  "
                  >{{ row.scoreText }}</a
                >
              } @else if (row.week === thisWeek() && row.opponent) {
                <span class="text-sm text-muted-color">This week</span>
              } @else {
                <span class="text-muted-color">–</span>
              }
            </td>
            <td class="text-muted-color">
              @if (row.result) {
                <i class="pi pi-angle-right text-xs" aria-hidden="true"></i>
              }
            </td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (error()) {
      <app-section-error message="Couldn't load schedule" (retry)="retry.emit()" />
    } @else {
      <app-table-skeleton class="block px-4 pb-3" [rows]="10" [cols]="5" label="Loading schedule" />
    }
  `,
})
export class TeamScheduleComponent {
  private readonly locale = inject(LOCALE_ID);

  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  readonly teamId = input<number>();
  /** `undefined` while loading. */
  readonly info = input<FlightInfo>();
  /** The flight's matches; `undefined` while loading. */
  readonly matches = input<MatchSummary[]>();
  /** The match whose scorecard is open. */
  readonly openMatchId = input<number>();
  readonly today = input(new Date());

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  readonly thisWeek = computed(() => {
    const info = this.info();
    return info ? currentWeek(info, this.today()) : 0;
  });

  readonly rows = computed<ScheduleRow[] | undefined>(() => {
    const info = this.info();
    const matches = this.matches();
    const teamId = this.teamId();
    if (!info || !matches || teamId === undefined) {
      return undefined;
    }
    return teamSeason(matches, teamId, info.weeks).map((week) => {
      const result = matchResult(week.score);
      return {
        ...week,
        date: formatDate(weekStart(info, week.week), 'MMM d', this.locale),
        result,
        resultName: result && RESULT_NAMES[result],
        severity: result && RESULT_SEVERITY[result],
        scoreText: week.score ? scoreText(week.score[0], week.score[1]) : undefined,
      };
    });
  });
}
