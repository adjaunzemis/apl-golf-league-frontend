import { Component, ChangeDetectionStrategy, computed, input, signal, output } from '@angular/core';
import { TitleCasePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { TabsModule } from 'primeng/tabs';
import { TableModule } from 'primeng/table';
import { ToggleButtonChangeEvent, ToggleButtonModule } from 'primeng/togglebutton';
import { CheckboxModule } from 'primeng/checkbox';

import { FlightStatistics } from 'src/app/shared/flight.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-flight-statistics',
  templateUrl: './flight-statistics.component.html',
  styleUrl: './flight-statistics.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TitleCasePipe,
    DecimalPipe,
    FormsModule,
    CardModule,
    TabsModule,
    TableModule,
    ToggleButtonModule,
    CheckboxModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class FlightStatisticsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly statistics = input<FlightStatistics>();
  readonly matchCountLimit = input(3);
  readonly pagination = input(true);
  readonly hideSubstitutesToggle = input(false);

  readonly scoringMode = signal<'gross' | 'net'>('gross');
  labelScoringModeGross = 'Scoring Mode: Gross';
  labelScoringModeNet = 'Scoring Mode: Net';

  readonly showSubstitutes = signal(false);
  labelShowSubstitutesOn = 'Substitutes: Include';
  labelShowSubstitutesOff = 'Substitutes: Exclude';

  readonly filterLowMatchCount = signal(true);
  readonly labelFilterLowMatchCountEnabled = computed(
    () => `Min Matches: ${this.matchCountLimit()}`,
  );
  labelFilterLowMatchCountDisabled = 'Min Matches: n/a';

  /** One row per golfer, filtered and scored per the toggles; `undefined` while loading. */
  readonly displayStatistics = computed<GolferStatistics[] | undefined>(() => {
    const statistics = this.statistics();
    if (!statistics) {
      return undefined;
    }
    const showSubstitutes = this.showSubstitutes();
    const filterLowMatchCount = this.filterLowMatchCount();
    const scoringMode = this.scoringMode();

    return statistics.golfers
      .filter((golfer) => showSubstitutes || golfer.golfer_team_role !== 'Substitute')
      .filter((golfer) => !filterLowMatchCount || golfer.num_matches >= this.matchCountLimit())
      .map((golfer) => {
        const golferScoring = scoringMode == 'gross' ? golfer.gross_scoring : golfer.net_scoring;
        return {
          golfer_id: golfer.golfer_id,
          golfer_name: golfer.golfer_name,
          golfer_team_id: golfer.golfer_team_id,
          golfer_team_role: golfer.golfer_team_role,
          num_matches: golfer.num_matches,
          num_rounds: golfer.num_rounds,
          num_holes: golfer.num_holes,
          num_par_3_holes: golfer.num_par_3_holes,
          num_par_4_holes: golfer.num_par_4_holes,
          num_par_5_holes: golfer.num_par_5_holes,
          points_won: golfer.points_won,
          avg_points_won: golfer.avg_points_won,
          avg_score: golferScoring.avg_score,
          avg_score_to_par: golferScoring.avg_score_to_par,
          avg_par_3_score: golferScoring.avg_par_3_score,
          avg_par_4_score: golferScoring.avg_par_4_score,
          avg_par_5_score: golferScoring.avg_par_5_score,
          num_aces: golferScoring.num_aces,
          num_albatrosses: golferScoring.num_albatrosses,
          num_eagles: golferScoring.num_eagles,
          num_birdies: golferScoring.num_birdies,
          num_pars: golferScoring.num_pars,
          num_bogeys: golferScoring.num_bogeys,
          num_double_bogeys: golferScoring.num_double_bogeys,
          num_others: golferScoring.num_others,
        };
      });
  });

  onChangeScoringMode(event: ToggleButtonChangeEvent): void {
    this.scoringMode.set(event.checked ? 'net' : 'gross');
  }

  onChangeShowSubstitutes(event: ToggleButtonChangeEvent): void {
    this.showSubstitutes.set(!!event.checked);
  }

  onChangeFilterLowMatchCount(event: ToggleButtonChangeEvent): void {
    this.filterLowMatchCount.set(!event.checked);
  }
}

interface GolferStatistics {
  golfer_id: number;
  golfer_name: string;
  golfer_team_id: number;
  golfer_team_role: string;
  num_matches: number;
  num_rounds: number;
  num_holes: number;
  num_par_3_holes: number;
  points_won: number;
  avg_points_won: number;
  avg_score: number;
  avg_score_to_par: number;
  avg_par_3_score: number;
  num_par_4_holes: number;
  avg_par_4_score: number;
  num_par_5_holes: number;
  avg_par_5_score: number;
  num_aces: number;
  num_albatrosses: number;
  num_eagles: number;
  num_birdies: number;
  num_pars: number;
  num_bogeys: number;
  num_double_bogeys: number;
  num_others: number;
}
