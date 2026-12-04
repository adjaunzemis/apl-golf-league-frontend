import { DecimalPipe } from '@angular/common';
import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { SkeletonModule } from 'primeng/skeleton';

import { GolferStatistics } from 'src/app/shared/golfer.model';
import { range } from 'src/app/shared/skeleton/skeleton-utils';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-golfer-statistics',
  templateUrl: './golfer-statistics.component.html',
  styleUrl: './golfer-statistics.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, ChartModule, SkeletonModule, SectionErrorComponent],
})
export class GolferStatisticsComponent {
  /** `undefined` while loading. */
  readonly statistics = input<GolferStatistics>();
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  readonly chartData = computed(() => this.buildChartData(this.statistics()));
  /** Placeholder tiles while loading, matching the rows of numbers: 2, 2, then 6 scoring counts. */
  protected readonly skeletonTileRows = [2, 2, 6].map((n) => range(n));
  chartOptions = {
    scales: {
      r: {
        suggestedMin: -0.5,
        suggestedMax: 0.5,
        reverse: false,
      },
    },
  };

  private buildChartData(statistics?: GolferStatistics): StatisticsChartData | undefined {
    if (!statistics || statistics.num_rounds == 0) {
      return undefined;
    }

    return {
      labels: ['Par 4', 'Par 5', 'Par 3'],
      datasets: [
        {
          label: 'Gross',
          borderColor: '#1D73B8',
          pointBackgroundColor: '#1D73B8',
          pointBorderColor: '#1D73B8',
          pointHoverBackgroundColor: 'black',
          pointHoverBorderColor: '#1D73B8',
          data: [
            statistics.gross_scoring.avg_par_4_score - 4,
            statistics.gross_scoring.avg_par_5_score - 5,
            statistics.gross_scoring.avg_par_3_score - 3,
          ],
        },
        {
          label: 'Net',
          borderColor: '#FFAE42',
          pointBackgroundColor: '#FFAE42',
          pointBorderColor: '#FFAE42',
          pointHoverBackgroundColor: 'black',
          pointHoverBorderColor: '#FFAE42',
          data: [
            statistics.net_scoring.avg_par_4_score - 4,
            statistics.net_scoring.avg_par_5_score - 5,
            statistics.net_scoring.avg_par_3_score - 3,
          ],
        },
      ],
    };
  }
}

interface StatisticsChartData {
  labels: string[];
  datasets: StatisticsChartDataset[];
}

interface StatisticsChartDataset {
  label: string;
  data: (number | null)[];
  borderColor?: string;
  pointBackgroundColor?: string;
  pointBorderColor?: string;
  pointHoverBackgroundColor?: string;
  pointHoverBorderColor?: string;
}
