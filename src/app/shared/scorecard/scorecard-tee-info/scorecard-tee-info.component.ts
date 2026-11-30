import { Component, Input, OnChanges, OnInit, ChangeDetectionStrategy, input } from '@angular/core';

import { HoleResultData } from '../../hole-result.model';
import { Hole } from '../../hole.model';
import { NgStyle } from '@angular/common';

@Component({
  selector: 'app-scorecard-tee-info',
  templateUrl: './scorecard-tee-info.component.html',
  styleUrls: ['./scorecard-tee-info.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgStyle],
})
export class ScorecardTeeInfoComponent implements OnInit, OnChanges {
  @Input() showDetails = false;

  @Input() holes: Hole[] = [];
  readonly holeResultData = input.required<HoleResultData[]>();

  readonly name = input<string>();
  readonly gender = input<string>();
  readonly rating = input<number>();
  readonly slope = input<number>();
  readonly color = input('none');

  totalPar = 0;
  totalYardage = 0;

  ngOnInit(): void {
    if (this.holes.length == 0) {
      this.holes = this.holeResultData().map(function (holeResult: HoleResultData) {
        return {
          id: holeResult.hole_id,
          number: holeResult.number,
          par: holeResult.par,
          stroke_index: holeResult.stroke_index,
          yardage: holeResult.yardage,
        };
      });
    }

    this.totalPar = this.holes.reduce(function (prev: number, cur: Hole) {
      return cur.par ? prev + cur.par : 0;
    }, 0);

    this.totalYardage = this.holes.reduce(function (prev: number, cur: Hole) {
      return cur.yardage ? prev + cur.yardage : 0;
    }, 0);
  }

  ngOnChanges(): void {
    if (this.holeResultData()) {
      this.holes = [];
    }
    this.ngOnInit();
  }

  toggleDetails(): void {
    this.showDetails = !this.showDetails;
  }
}
