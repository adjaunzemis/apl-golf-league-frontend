import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ChartModule } from 'primeng/chart';
import { Skeleton } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { ChartData, ChartOptions } from 'chart.js';

import { GolferData } from 'src/app/shared/golfer.model';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { handicapTrendSummary } from '../golfer-page';

/**
 * The Handicap trend panel of the golfer page (#395): the season's differentials and index as a
 * chart, and on request the rounds the current index comes from, whatever season they were in.
 */
@Component({
  selector: 'app-golfer-handicap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, ChartModule, Skeleton, TableModule, SectionErrorComponent],
  host: { class: 'block' },
  template: `
    @if (scoringRecordError()) {
      <app-section-error
        message="Couldn't load the handicap record"
        (retry)="retryScoringRecord.emit()"
      />
    } @else if (scoringRecord(); as record) {
      @if (record.length > 0) {
        <div class="h-48 px-4" role="img" [attr.aria-label]="summary()">
          <p-chart type="line" [data]="chartData()" [options]="chartOptions" height="12rem" />
        </div>
      } @else {
        <p class="px-4 text-sm text-muted-color">No rounds for the handicap this season.</p>
      }
    } @else {
      <div class="px-4" role="status" aria-busy="true" aria-label="Loading handicap trend">
        <p-skeleton height="12rem" />
      </div>
    }

    @if (golfer()) {
      <button
        type="button"
        class="mx-2 mt-2 mb-1 flex items-center gap-2 rounded-md px-2 py-1 text-sm font-semibold hover:bg-emphasis"
        [attr.aria-expanded]="showRounds()"
        aria-controls="golfer-index-rounds"
        (click)="showRounds.set(!showRounds())"
      >
        <i class="pi text-xs" [class]="showRounds() ? 'pi-chevron-down' : 'pi-chevron-right'"></i>
        Rounds in the index ({{ activeRounds().length }})
        @if (activeIndex() !== undefined) {
          <span class="font-normal text-muted-color">
            index {{ activeIndex() | number: '1.1-1' }}
          </span>
        }
      </button>
    }
    @if (golfer() && showRounds()) {
      <p-table
        id="golfer-index-rounds"
        [dt]="compactTable"
        [value]="activeRounds()"
        dataKey="round_id"
      >
        <ng-template #header>
          <tr class="text-[0.8125rem] whitespace-nowrap [&>th]:font-medium">
            <th class="text-left">Date</th>
            <th class="text-left">Course</th>
            <th class="text-right">Gross</th>
            <th class="text-right">Diff</th>
          </tr>
        </ng-template>
        <ng-template #body let-round>
          <tr>
            <td class="tabular-nums">{{ round.date_played | date: 'M/d/yy' }}</td>
            <td>{{ round.course_name }}</td>
            <td class="text-right tabular-nums">{{ round.gross_score }}</td>
            <td class="text-right tabular-nums">
              {{ round.score_differential | number: '1.1-1' }}
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td colspan="4" class="text-muted-color">No rounds count toward an index yet.</td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (!golfer() && !golferError()) {
      <div class="px-4 py-3" role="status" aria-busy="true" aria-label="Loading index rounds">
        <p-skeleton width="12rem" height="1.25rem" />
      </div>
    } @else {
      <div class="pb-2"></div>
    }
  `,
})
export class GolferHandicapComponent {
  /** `undefined` while loading. */
  readonly golfer = input<GolferData>();
  /** `undefined` while loading. */
  readonly scoringRecord = input<ScoringRecordRound[]>();
  /** The golfer failed to load (the page header offers Retry). */
  readonly golferError = input(false);
  readonly scoringRecordError = input(false);
  readonly retryScoringRecord = output();

  protected readonly compactTable = compactTable;
  /** The index's rounds, which can reach into earlier seasons, show on request. */
  protected readonly showRounds = signal(false);

  protected readonly activeIndex = computed(
    () => this.golfer()?.handicap_index_data?.active_handicap_index ?? undefined,
  );

  /** The rounds behind the current index, newest first; may reach into earlier seasons. */
  protected readonly activeRounds = computed(() =>
    [...(this.golfer()?.handicap_index_data?.active_rounds ?? [])].sort(
      (a, b) => new Date(b.date_played).getTime() - new Date(a.date_played).getTime(),
    ),
  );

  protected readonly summary = computed(() => handicapTrendSummary(this.scoringRecord() ?? []));

  protected readonly chartData = computed((): HandicapChartData => {
    const record = this.scoringRecord() ?? [];
    return {
      labels: record.map((round) => {
        const date = new Date(round.date_played);
        return `${date.getMonth() + 1}/${date.getDate()}`;
      }),
      datasets: [
        {
          type: 'line',
          label: 'Handicap index',
          data: record.map((round) => round.handicap_index),
          order: 0,
          borderColor: '#ea580c',
          backgroundColor: '#ea580c',
          pointRadius: 0,
        },
        {
          type: 'bar',
          label: 'Differential',
          data: record.map((round) => round.score_differential),
          order: 1,
          backgroundColor: '#93c5fd',
        },
      ],
    };
  });

  protected readonly chartOptions: ChartOptions<'bar' | 'line'> = {
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: 'index' },
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
  };
}

type HandicapChartData = ChartData<'bar' | 'line', (number | null)[], string>;
