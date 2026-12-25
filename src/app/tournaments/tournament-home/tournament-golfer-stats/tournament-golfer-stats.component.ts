import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { Tooltip } from 'primeng/tooltip';

import { TournamentStatistics } from 'src/app/shared/tournament.model';
import {
  cellText,
  columnClass,
  CompactColumn,
  compactTable,
  headerClass,
} from 'src/app/shared/compact-table/compact-table';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { ScoreKind } from '../tournament-home';

type StatsView = 'scoring' | 'holes';

/** A golfer's line: their gross or net scoring, flattened for the table. */
interface StatsRow {
  golfer_id: number;
  golfer_name: string;
  team: string;
  /** The golfer's total over the tournament's rounds. */
  score: number;
  to_par: number;
  eagles: number;
  birdies: number;
  pars: number;
  bogeys: number;
  doubles: number;
  par_3: number;
  par_4: number;
  par_5: number;
}

const decimal = (value: number) => (Number.isFinite(value) ? value.toFixed(2) : '–');
const toPar = (value: number) =>
  !Number.isFinite(value) ? '–' : value > 0 ? `+${value}` : value === 0 ? 'E' : String(value);

const TEAM: CompactColumn<StatsRow> = { field: 'team', label: 'Team', hideBelow: 'lg' };

const VIEWS: Record<StatsView, CompactColumn<StatsRow>[]> = {
  scoring: [
    TEAM,
    { field: 'score', label: 'Score', numeric: true },
    { field: 'eagles', label: 'Eagles', title: 'Eagles or better', numeric: true, hideBelow: 'xl' },
    { field: 'birdies', label: 'Birdies', numeric: true, hideBelow: 'sm' },
    { field: 'pars', label: 'Pars', numeric: true, hideBelow: 'sm' },
    { field: 'bogeys', label: 'Bogeys', numeric: true, hideBelow: 'md' },
    { field: 'doubles', label: 'Dbl+', title: 'Double bogeys or worse', numeric: true },
  ],
  holes: [
    TEAM,
    { field: 'to_par', label: 'To par', numeric: true, format: (r) => toPar(r.to_par) },
    {
      field: 'par_3',
      label: 'Par 3',
      title: 'Average on par 3s',
      numeric: true,
      format: (r) => decimal(r.par_3),
    },
    {
      field: 'par_4',
      label: 'Par 4',
      title: 'Average on par 4s',
      numeric: true,
      format: (r) => decimal(r.par_4),
    },
    {
      field: 'par_5',
      label: 'Par 5',
      title: 'Average on par 5s',
      numeric: true,
      format: (r) => decimal(r.par_5),
    },
  ],
};

let nextId = 0;

/**
 * A tournament's golfer stats (#398): scoring or averages by hole type, gross or net. Every golfer
 * is in the table, which scrolls inside its panel. Names link to the golfer's page.
 */
@Component({
  selector: 'app-tournament-golfer-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  imports: [
    FormsModule,
    RouterLink,
    SelectButton,
    TableModule,
    Tooltip,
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
      <span class="sr-only" [id]="ids.kind">Scores</span>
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
      <p-table
        [dt]="compactTable"
        [value]="rows"
        dataKey="golfer_id"
        sortField="score"
        [sortOrder]="1"
        stripedRows
      >
        <ng-template #header>
          <tr class="sticky top-0 z-1">
            <th class="text-left text-[0.8125rem] font-medium" pSortableColumn="golfer_name">
              Golfer <p-sorticon class="ml-1" field="golfer_name" />
            </th>
            @for (column of columns(); track column.field) {
              <th
                [class]="headerClass(column)"
                [pSortableColumn]="column.field"
                [pTooltip]="column.title"
                tooltipEvent="both"
                tooltipPosition="top"
              >
                @if (column.title) {
                  <span aria-hidden="true">{{ column.label }}</span>
                  <span class="sr-only">{{ column.title }}</span>
                } @else {
                  {{ column.label }}
                }
                <p-sorticon class="ml-1" [field]="column.field" />
              </th>
            }
          </tr>
        </ng-template>
        <ng-template #body let-row>
          <tr>
            <td>
              <a
                class="text-primary hover:underline"
                routerLink="/golfer"
                [queryParams]="{ id: row.golfer_id }"
                >{{ row.golfer_name }}</a
              >
            </td>
            @for (column of columns(); track column.field) {
              <td [class]="columnClass(column)">{{ cellText(column, row) }}</td>
            }
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td [attr.colspan]="columns().length + 1" class="text-muted-color">
              No scores posted yet
            </td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (error()) {
      <app-section-error message="Couldn't load golfer stats" (retry)="retry.emit()" />
    } @else {
      <app-table-skeleton
        class="block px-4 pb-3"
        [rows]="5"
        [cols]="5"
        label="Loading golfer stats"
      />
    }
  `,
})
export class TournamentGolferStatsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly statistics = input<TournamentStatistics>();
  /** Team names by id, for the Team column. */
  readonly teamNames = input<ReadonlyMap<number, string>>(new Map());

  protected readonly compactTable = compactTable;
  protected readonly columnClass = columnClass;
  protected readonly headerClass = headerClass;
  protected readonly cellText = cellText;

  private readonly id = nextId++;
  protected readonly ids = {
    view: `golfer-stats-view-${this.id}`,
    kind: `golfer-stats-kind-${this.id}`,
  };

  readonly view = signal<StatsView>('scoring');
  readonly views: { label: string; value: StatsView }[] = [
    { label: 'Scoring', value: 'scoring' },
    { label: 'By hole type', value: 'holes' },
  ];
  readonly kind = signal<ScoreKind>('gross');
  readonly kinds: { label: string; value: ScoreKind }[] = [
    { label: 'Gross', value: 'gross' },
    { label: 'Net', value: 'net' },
  ];

  readonly columns = computed(() => VIEWS[this.view()]);

  /** One row per golfer who played, from the scoring picked; `undefined` while loading. */
  readonly rows = computed<StatsRow[] | undefined>(() => {
    const statistics = this.statistics();
    if (!statistics) {
      return undefined;
    }
    const kind = this.kind();
    const teams = this.teamNames();
    return statistics.golfers
      .filter((golfer) => golfer.num_rounds > 0)
      .map((golfer) => {
        const s = kind === 'gross' ? golfer.gross_scoring : golfer.net_scoring;
        return {
          golfer_id: golfer.golfer_id,
          golfer_name: golfer.golfer_name,
          team: teams.get(golfer.golfer_team_id) ?? '',
          // A round per track: an 18-hole tournament on two nines is two rounds
          score: Math.round(s.avg_score * golfer.num_rounds),
          to_par: Math.round(s.avg_score_to_par * golfer.num_rounds),
          eagles: s.num_aces + s.num_albatrosses + s.num_eagles,
          birdies: s.num_birdies,
          pars: s.num_pars,
          bogeys: s.num_bogeys,
          doubles: s.num_double_bogeys + s.num_others,
          par_3: s.avg_par_3_score,
          par_4: s.avg_par_4_score,
          par_5: s.avg_par_5_score,
        };
      });
  });
}
