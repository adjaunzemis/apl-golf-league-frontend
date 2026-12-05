import { Component, ChangeDetectionStrategy, computed, input, model } from '@angular/core';

import { HoleResultData } from '../../hole-result.model';
import { Hole } from '../../hole.model';
import { ScoreMode } from '../../score-mode.model';
import { Bind } from 'primeng/bind';
import { Select } from 'primeng/select';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-scorecard-hole-line',
  templateUrl: './scorecard-hole-line.component.html',
  styleUrl: './scorecard-hole-line.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bind, Select, FormsModule],
})
export class ScorecardHoleLineComponent {
  readonly holeResultData = input.required<HoleResultData[]>();
  /** The holes to number, from the round's hole results. */
  readonly holes = computed<Hole[]>(() =>
    this.holeResultData().map((holeResult) => ({
      id: holeResult.hole_id,
      number: holeResult.number,
      par: holeResult.par,
      stroke_index: holeResult.stroke_index,
      yardage: holeResult.yardage,
    })),
  );

  /** Gross, adjusted gross or net; a parent binds `[(selectedScoreMode)]`. */
  readonly selectedScoreMode = model<string>();
  scoreModes = [ScoreMode.GROSS, ScoreMode.ADJ_GROSS, ScoreMode.NET];

  readonly showScoreModeButtons = input(true);
}
