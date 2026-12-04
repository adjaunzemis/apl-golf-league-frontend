import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { ToggleButtonChangeEvent, ToggleButtonModule } from 'primeng/togglebutton';

import { RoundData } from 'src/app/shared/round.model';
import { InitialsPipe } from 'src/app/shared/initials.pipe';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-golfer-rounds',
  templateUrl: './golfer-rounds.component.html',
  styleUrl: './golfer-rounds.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    CardModule,
    TableModule,
    ToggleButtonModule,
    InputTextModule,
    InitialsPipe,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class GolferRoundsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly rounds = input<RoundData[]>();
  readonly pagination = input(true);

  scoringMode = 'gross';
  labelScoringModeGross = 'Scoring Mode: Gross';
  labelScoringModeNet = 'Scoring Mode: Net';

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
