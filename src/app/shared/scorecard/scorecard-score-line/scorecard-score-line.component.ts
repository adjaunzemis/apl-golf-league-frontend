import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';

import { HoleResultData } from '../../hole-result.model';
import { RoundData } from '../../round.model';
import { ScoreMode } from '../../score-mode.model';
import { RouterLink } from '@angular/router';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { computeHandicapStrokes } from '../../handicap';
import { holeScoreState } from '../hole-score';

@Component({
  selector: 'app-scorecard-score-line',
  templateUrl: './scorecard-score-line.component.html',
  styleUrl: './scorecard-score-line.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgClass, FormsModule],
})
export class ScorecardScoreLineComponent {
  /**
   * The round to show. Score and handicap entry edit it in place, then emit `roundChange` with it,
   * so a parent can bind `[(round)]`.
   */
  readonly round = input.required<RoundData>();
  readonly roundChange = output<RoundData>();

  readonly scoreMode = input<string>(ScoreMode.GROSS);

  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  protected readonly holeScoreState = holeScoreState;

  readonly linkToGolferHome = input(false);

  readonly showScores = input(true);
  readonly enterScores = input(false);
  readonly teamScore = input(false);
  readonly editHandicap = input(false);

  onHoleScoreChanged(): void {
    this.roundChange.emit(this.round());
  }

  onGolferHandicapChanged(): void {
    const round = this.round();
    for (const hole of round.holes) {
      hole.handicap_strokes = computeHandicapStrokes(
        hole.stroke_index,
        round.golfer_playing_handicap,
      );
    }
    this.roundChange.emit(round);
  }

  getRoundScore(): number {
    const scoreMode = this.scoreMode();
    if (scoreMode === ScoreMode.ADJ_GROSS) {
      return this.round()
        .holes.map((hole) => hole.adjusted_gross_score)
        .reduce((prev, next) => prev + next);
    } else if (scoreMode === ScoreMode.NET) {
      return this.round()
        .holes.map((hole) => hole.net_score)
        .reduce((prev, next) => prev + next);
    } else {
      return this.round()
        .holes.map((hole) => hole.gross_score)
        .reduce((prev, next) => prev + next);
    }
  }

  getHoleScore(hole: HoleResultData): number {
    const scoreMode = this.scoreMode();
    if (scoreMode === ScoreMode.ADJ_GROSS) {
      return hole.adjusted_gross_score;
    } else if (scoreMode === ScoreMode.NET) {
      return hole.net_score;
    } else {
      return hole.gross_score;
    }
  }

  getHoleRelativeScore(hole: HoleResultData): number {
    return this.getHoleScore(hole) - hole.par;
  }

  getRelativeScoreString(): string {
    const relativeScore = this.getRoundScore() - this.round().tee_par;
    if (relativeScore > 0) {
      return '+' + relativeScore;
    } else if (relativeScore < 0) {
      return '' + relativeScore;
    } else {
      return 'E';
    }
  }

  abs(num: number): number {
    return Math.abs(num);
  }
}
