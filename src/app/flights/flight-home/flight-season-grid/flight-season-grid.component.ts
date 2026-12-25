import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  LOCALE_ID,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { RouterLink } from '@angular/router';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import {
  scheduleNumbers,
  scheduleTeams,
  scoreText,
  teamSeason,
  TeamWeek,
  weekStart,
} from '../flight-home';

interface GridCell extends TeamWeek {
  /** The opponent's number in the schedule. */
  opponentNumber?: number;
  /** "W", "L" or "T", once played. */
  result?: 'W' | 'L' | 'T';
}

/**
 * The full season as a grid (#393): a row per team, a column per week. Each cell shows the
 * opponent's number and, once played, the result, which links to the scorecard. The team column
 * stays put while the weeks scroll sideways.
 */
@Component({
  selector: 'app-flight-season-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  host: { class: 'block overflow-auto' },
  template: `
    <table class="w-full border-separate border-spacing-0 text-sm">
      <caption class="sr-only">
        Season schedule: each cell is the opponent's number, and the result once played
      </caption>
      <thead class="sticky top-0 z-2 bg-surface-0 dark:bg-surface-900">
        <tr class="text-[0.8125rem] font-medium text-muted-color">
          <th
            scope="col"
            class="sticky left-0 z-1 bg-surface-0 px-2 py-1 text-right dark:bg-surface-900"
          >
            #
          </th>
          <th
            scope="col"
            class="sticky left-8 z-1 bg-surface-0 px-2 py-1 text-left dark:bg-surface-900"
          >
            Team
          </th>
          @for (week of weeks(); track week.week) {
            <th
              scope="col"
              class="min-w-16 px-1 py-1 text-center font-medium"
              [class.bg-highlight]="week.week === currentWeek()"
            >
              <div>{{ week.week }}</div>
              <div class="font-normal whitespace-nowrap">{{ week.day }}</div>
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track row.id) {
          <tr class="odd:bg-surface-50 dark:odd:bg-surface-800">
            <td class="sticky left-0 bg-inherit px-2 py-1 text-right tabular-nums">
              {{ row.number }}
            </td>
            <th
              scope="row"
              class="sticky left-8 bg-inherit px-2 py-1 text-left font-normal whitespace-nowrap"
            >
              <a
                class="text-primary hover:underline"
                routerLink="/flight-team"
                [queryParams]="{ id: row.id }"
                >{{ row.name }}</a
              >
            </th>
            @for (cell of row.cells; track cell.week) {
              <td
                class="px-1 py-1 text-center tabular-nums"
                [class]="cellClass(cell)"
                [class.font-semibold]="cell.week === currentWeek()"
              >
                @if (cell.result && cell.match) {
                  <a
                    class="block rounded-sm text-color hover:underline"
                    routerLink="."
                    [queryParams]="{ match: cell.match.match_id }"
                    queryParamsHandling="merge"
                    [attr.aria-label]="
                      'Week ' +
                      cell.week +
                      ', ' +
                      resultName(cell) +
                      ' against ' +
                      cell.opponent +
                      ': scorecard'
                    "
                  >
                    <div>{{ cell.opponentNumber }}</div>
                    <div class="text-xs">{{ cell.result }} {{ score(cell) }}</div>
                  </a>
                } @else if (cell.opponent) {
                  <span [attr.aria-label]="'Week ' + cell.week + ' against ' + cell.opponent">{{
                    cell.opponentNumber
                  }}</span>
                } @else {
                  <span class="text-muted-color" [attr.aria-label]="'Week ' + cell.week + ': bye'"
                    >–</span
                  >
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class FlightSeasonGridComponent {
  private readonly locale = inject(LOCALE_ID);

  readonly info = input.required<FlightInfo>();
  readonly matches = input.required<MatchSummary[]>();
  readonly currentWeek = input(0);

  readonly weeks = computed(() =>
    Array.from({ length: this.info().weeks }, (_, i) => ({
      week: i + 1,
      day: formatDate(weekStart(this.info(), i + 1), 'MMM d', this.locale),
    })),
  );

  readonly rows = computed(() => {
    const matches = this.matches();
    const numbers = scheduleNumbers(matches);
    return scheduleTeams(matches)
      .map((team) => ({
        ...team,
        number: numbers.get(team.id) ?? 0,
        cells: teamSeason(matches, team.id, this.info().weeks).map((week): GridCell => {
          const opponentId = week.match
            ? week.home
              ? week.match.away_team_id
              : week.match.home_team_id
            : undefined;
          return {
            ...week,
            opponentNumber: opponentId === undefined ? undefined : numbers.get(opponentId),
            result: week.score
              ? week.score[0] > week.score[1]
                ? 'W'
                : week.score[0] < week.score[1]
                  ? 'L'
                  : 'T'
              : undefined,
          };
        }),
      }))
      .sort((a, b) => a.number - b.number);
  });

  // Status colors, raw palette: wins green, ties the accent, losses plain
  protected cellClass(cell: GridCell): string {
    switch (cell.result) {
      case 'W':
        return 'bg-green-50 dark:bg-green-950';
      case 'T':
        return 'bg-primary-50 dark:bg-primary-950';
      default:
        return '';
    }
  }

  protected score(cell: GridCell): string {
    return cell.score ? scoreText(cell.score[0], cell.score[1]).replace(/ /g, '') : '';
  }

  protected resultName(cell: GridCell): string {
    return cell.result === 'W' ? 'won' : cell.result === 'L' ? 'lost' : 'tied';
  }
}
