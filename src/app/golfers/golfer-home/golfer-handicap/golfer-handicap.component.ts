import {
  Component,
  OnChanges,
  OnInit,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
} from '@angular/core';
import { DatePipe, DecimalPipe, NgClass } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';
import { TableModule } from 'primeng/table';
import { ChartData, ChartOptions } from 'chart.js';

import { GolferData } from 'src/app/shared/golfer.model';
import { RoundSummary } from 'src/app/shared/round.model';
import { InitialsPipe } from 'src/app/shared/initials.pipe';
import { ScoringRecordRound } from 'src/app/shared/handicap.model';

@Component({
  selector: 'app-golfer-handicap',
  templateUrl: './golfer-handicap.component.html',
  styleUrl: './golfer-handicap.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, NgClass, CardModule, TableModule, ChartModule, InitialsPipe],
})
export class GolferHandicapComponent implements OnInit, OnChanges {
  readonly golfer = input.required<GolferData>();
  readonly scoringRecord = input.required<ScoringRecordRound[]>();
  readonly pagination = input(true);

  chartData: HandicapChartData | undefined;

  // private footer = (tooltipItems: any[]) => {
  //   let sum = 0;
  //   tooltipItems.forEach(function(tooltipItem) {
  //     sum += tooltipItem.parsed.y;
  //   });
  //   return 'Sum: ' + sum;
  // };

  chartOptions: ChartOptions<'bar' | 'line'> = {
    interaction: {
      intersect: false,
      mode: 'index',
    },
    plugins: {
      tooltip: {
        callbacks: {
          // footer: this.footer,
        },
      },
    },
  };

  rounds!: RoundSummary[];
  pending_rounds!: RoundSummary[];

  ngOnInit(): void {
    this.rounds = [];
    const golfer = this.golfer();
    if (golfer.handicap_index_data) {
      this.rounds.push(...golfer.handicap_index_data.active_rounds);
    }

    this.pending_rounds = [];
    if (golfer.handicap_index_data) {
      this.pending_rounds.push(...golfer.handicap_index_data.pending_rounds);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['scoringRecord']) {
      this.chartData = this.updateChartData();
    }
  }

  getActiveIndex(): number | null {
    const golfer = this.golfer();
    if (golfer && golfer.handicap_index_data && golfer.handicap_index_data.active_handicap_index) {
      return golfer.handicap_index_data.active_handicap_index;
    }
    return null;
  }

  getActiveIndexDate(): Date | null {
    const golfer = this.golfer();
    if (golfer && golfer.handicap_index_data && golfer.handicap_index_data.active_date) {
      return golfer.handicap_index_data.active_date;
    }
    return null;
  }

  getPendingIndex(): number | null {
    const golfer = this.golfer();
    if (golfer && golfer.handicap_index_data && golfer.handicap_index_data.pending_handicap_index) {
      return golfer.handicap_index_data.pending_handicap_index;
    }
    return null;
  }

  isPendingRound(roundId: number): boolean {
    const golfer = this.golfer();
    if (!golfer || !golfer.handicap_index_data || !golfer.handicap_index_data.pending_rounds) {
      return false;
    }

    const pendingRoundIds = golfer.handicap_index_data?.pending_rounds.map(
      (round) => round.round_id,
    );
    return pendingRoundIds?.includes(roundId);
  }

  updateChartData(): HandicapChartData | undefined {
    const scoringRecord = this.scoringRecord();
    if (!this.golfer() || !scoringRecord) {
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
