import { Component, ChangeDetectionStrategy, computed, input, linkedSignal } from '@angular/core';

import { HoleResultData } from '../../hole-result.model';
import { Hole } from '../../hole.model';
import { NgStyle } from '@angular/common';

@Component({
  selector: 'app-scorecard-tee-info',
  templateUrl: './scorecard-tee-info.component.html',
  styleUrl: './scorecard-tee-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgStyle],
})
export class ScorecardTeeInfoComponent {
  /** Start with the handicap and yardage rows showing; clicking the par row toggles them. */
  readonly showDetails = input(false);
  readonly detailsShown = linkedSignal(() => this.showDetails());

  readonly holeResultData = input.required<HoleResultData[]>();
  /** The holes, from the round's hole results. */
  readonly holes = computed<Hole[]>(() =>
    this.holeResultData().map((holeResult) => ({
      id: holeResult.hole_id,
      number: holeResult.number,
      par: holeResult.par,
      stroke_index: holeResult.stroke_index,
      yardage: holeResult.yardage,
    })),
  );

  readonly name = input<string>();
  readonly gender = input<string>();
  readonly rating = input<number>();
  readonly slope = input<number>();
  readonly color = input('none');

  readonly totalPar = computed(() =>
    this.holes().reduce(function (prev: number, cur: Hole) {
      return cur.par ? prev + cur.par : 0;
    }, 0),
  );

  readonly totalYardage = computed(() =>
    this.holes().reduce(function (prev: number, cur: Hole) {
      return cur.yardage ? prev + cur.yardage : 0;
    }, 0),
  );

  toggleDetails(): void {
    this.detailsShown.update((shown) => !shown);
  }
}
