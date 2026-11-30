import { Component, Input, ChangeDetectionStrategy, input, output } from '@angular/core';

import { HoleResultData } from '../../hole-result.model';
import { RoundData } from '../../round.model';
import { ScoreMode } from '../../score-mode.model';
import { RouterLink } from '@angular/router';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-scorecard-score-line',
  templateUrl: './scorecard-score-line.component.html',
  styleUrls: ['./scorecard-score-line.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, NgClass, FormsModule],
})
export class ScorecardScoreLineComponent {
  @Input({ required: true }) round!: RoundData;
  readonly roundChange = output<RoundData>();

  readonly scoreMode = input<string>(ScoreMode.GROSS);

  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  readonly linkToGolferHome = input(false);

  readonly showScores = input(true);
  readonly enterScores = input(false);
  readonly teamScore = input(false);
  readonly editHandicap = input(false);

  onHoleScoreChanged(): void {
    this.roundChange.emit(this.round);
  }

  onGolferHandicapChanged(): void {
    for (const hole of this.round.holes) {
      hole.handicap_strokes = this.computeHandicapStrokes(
        hole.stroke_index,
        this.round.golfer_playing_handicap,
      );
    }
    this.roundChange.emit(this.round);
  }

  getRoundScore(): number {
    const scoreMode = this.scoreMode();
    if (scoreMode === ScoreMode.ADJ_GROSS) {
      return this.round.holes
        .map((hole) => hole.adjusted_gross_score)
        .reduce((prev, next) => prev + next);
    } else if (scoreMode === ScoreMode.NET) {
      return this.round.holes.map((hole) => hole.net_score).reduce((prev, next) => prev + next);
    } else {
      return this.round.holes.map((hole) => hole.gross_score).reduce((prev, next) => prev + next);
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
    const relativeScore = this.getRoundScore() - this.round.tee_par;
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

  private computeHandicapStrokes(strokeIndex: number, playingHandicap: number | undefined): number {
    if (playingHandicap === undefined) {
      return 0;
    }
    if (playingHandicap < 0) {
      // plus-handicap
      return -playingHandicap * 2 > 18 - strokeIndex ? -1 : 0;
    }
    return (
      Math.floor((playingHandicap * 2) / 18) + ((playingHandicap * 2) % 18 >= strokeIndex ? 1 : 0)
    );
  }
}
