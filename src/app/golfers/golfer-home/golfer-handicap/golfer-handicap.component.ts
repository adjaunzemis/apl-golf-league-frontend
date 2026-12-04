import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { ChartData, ChartOptions } from 'chart.js';

import { GolferData } from 'src/app/shared/golfer.model';
import { InitialsPipe } from 'src/app/shared/initials.pipe';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-golfer-handicap',
  templateUrl: './golfer-handicap.component.html',
  styleUrl: './golfer-handicap.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    NgClass,
    CardModule,
    TableModule,
    ChartModule,
    SkeletonModule,
    InitialsPipe,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class GolferHandicapComponent {
  /** `undefined` while loading. */
  readonly golfer = input<GolferData>();
  /** `undefined` while loading. */
  readonly scoringRecord = input<ScoringRecordRound[]>();
  /** The golfer failed to load (the golfer card offers Retry), so the index is unknown. */
  readonly golferError = input(false);
  /** The scoring record failed to load: show a message with Retry instead of the skeleton. */
  readonly scoringRecordError = input(false);
  readonly retryScoringRecord = output();
  readonly pagination = input(true);

  readonly chartData = computed(() => this.buildChartData(this.scoringRecord()));

  chartOptions: ChartOptions<'bar' | 'line'> = {
    interaction: {
      intersect: false,
      mode: 'index',
    },
  };

  getActiveIndex(): number | null {
    return this.golfer()?.handicap_index_data?.active_handicap_index || null;
  }

  getActiveIndexDate(): Date | null {
    return this.golfer()?.handicap_index_data?.active_date || null;
  }

  getPendingIndex(): number | null {
    return this.golfer()?.handicap_index_data?.pending_handicap_index || null;
  }

  isPendingRound(roundId: number): boolean {
    const pendingRounds = this.golfer()?.handicap_index_data?.pending_rounds;
    return !!pendingRounds?.some((round) => round.round_id === roundId);
  }

  private buildChartData(scoringRecord?: ScoringRecordRound[]): HandicapChartData | undefined {
    if (!scoringRecord) {
      return undefined;
    }

    const dates: string[] = [];
    const differentials: (number | null)[] = [];
    const handicaps: (number | null)[] = [];
    for (const round of scoringRecord) {
      const datePlayed = new Date(round.date_played);
      dates.push(datePlayed.toLocaleDateString());
      differentials.push(round.score_differential);
      handicaps.push(round.handicap_index);
    }

    return {
      labels: dates,
      datasets: [
        {
          type: 'line',
          label: 'Handicap Index',
          data: handicaps,
          order: 0,
          backgroundColor: '#FFAE42',
          borderColor: '#FFAE4290',
        },
        {
          type: 'bar',
          label: 'Score Differential',
          data: differentials,
          order: 1,
          backgroundColor: '#1D73B890',
        },
      ],
    };
  }
}

type HandicapChartData = ChartData<'bar' | 'line', (number | null)[], string>;
