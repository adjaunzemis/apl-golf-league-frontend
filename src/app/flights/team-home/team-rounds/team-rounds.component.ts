import {
  Component,
  ChangeDetectionStrategy,
  computed,
  input,
  viewChild,
  output,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { Table, TableModule } from 'primeng/table';
import { ToggleButtonChangeEvent, ToggleButtonModule } from 'primeng/togglebutton';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';

import { RoundData } from 'src/app/shared/round.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-team-rounds',
  templateUrl: './team-rounds.component.html',
  styleUrl: './team-rounds.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    CardModule,
    TableModule,
    ToggleButtonModule,
    SelectModule,
    InputTextModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class TeamRoundsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly rounds = input<RoundData[]>();
  private readonly table = viewChild(Table);

  /** Golfers to filter by, plus a blank option. */
  readonly golferNames = computed(() => [
    ...new Set((this.rounds() ?? []).map((round) => round.golfer_name)),
    '',
  ]);

  scoringMode = 'gross';
  labelScoringModeGross = 'Scoring Mode: Gross';
  labelScoringModeNet = 'Scoring Mode: Net';

  filterByGolfer(golferName: string | null): void {
    this.table()?.filterGlobal(golferName, 'contains');
  }

  onChangeScoringMode(event: ToggleButtonChangeEvent): void {
    if (event.checked) {
      this.scoringMode = 'net';
    } else {
      this.scoringMode = 'gross';
    }
  }

  getScoreForHole(round: RoundData, holeNum: number): number {
    if (this.scoringMode == 'net') {
      return round.holes[holeNum - 1].net_score;
    }
    if (this.scoringMode == 'adj_gross') {
      return round.holes[holeNum - 1].adjusted_gross_score;
    }
    return round.holes[holeNum - 1].gross_score;
  }

  isHoleScoreBelowPar(round: RoundData, holeNum: number): boolean {
    const score = this.getScoreForHole(round, holeNum);
    return score < round.holes[holeNum - 1].par;
  }

  isHoleScoreAbovePar(round: RoundData, holeNum: number): boolean {
    const score = this.getScoreForHole(round, holeNum);
    return score > round.holes[holeNum - 1].par;
  }

  isHoleScoreAtLeastTwoFromPar(round: RoundData, holeNum: number): boolean {
    const score = this.getScoreForHole(round, holeNum);
    return Math.abs(score - round.holes[holeNum - 1].par) > 1;
  }

  getRoundScore(round: RoundData): number {
    if (this.scoringMode == 'net') {
      return round.net_score;
    }
    if (this.scoringMode == 'adj_gross') {
      return round.adjusted_gross_score;
    }
    return round.gross_score;
  }

  getRoundScoreToPar(round: RoundData): string {
    const scoreToPar = this.getRoundScore(round) - round.tee_par;
    if (scoreToPar == 0) {
      return 'E';
    }
    if (scoreToPar > 0) {
      return '+' + scoreToPar;
    }
    return '' + scoreToPar;
  }

  isRoundScoreBelowPar(round: RoundData): boolean {
    return this.getRoundScore(round) < round.tee_par;
  }
}
