import {
  Component,
  OnChanges,
  OnInit,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  output,
} from '@angular/core';

import { RoundData } from '../../round.model';
import { NgClass } from '@angular/common';

@Component({
  selector: 'app-scorecard-title-line',
  templateUrl: './scorecard-title-line.component.html',
  styleUrl: './scorecard-title-line.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass],
})
export class ScorecardTitleLineComponent implements OnInit, OnChanges {
  readonly rounds = input.required<RoundData | RoundData[]>();

  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();

  /** For `[(selectedTeeRoundIdx)]`: the round whose tee is picked, or -1 if none matches. */
  readonly selectedTeeRoundIdx = input<number>();
  readonly selectedTeeRoundIdxChange = output<number>();

  course_name: string;
  track_name: string;
  date_played: Date;

  tees: TeeInfo[];
  selectedTee: TeeInfo;

  ngOnInit(): void {
    this.setRoundInfo();
    this.setTeeList();

    if (!this.selectedTee) {
      this.selectedTee = this.tees[0];
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.ngOnInit();
    if (changes['rounds']) {
      this.selectedTee = this.tees[0];
      this.selectedTeeRoundIdxChange.emit(0); // TODO: fix NG0100 error
    }
  }

  selectTee(tee: TeeInfo): void {
    this.selectedTee = tee;

    // Find a matching round for displaying tee details
    let roundIdx = -1;
    const rounds = this.rounds();
    if (rounds instanceof Array) {
      for (let rIdx = 0; rIdx < rounds.length; rIdx++) {
        const round = rounds[rIdx];
        if (round.tee_name === tee.name && round.tee_gender == tee.gender) {
          roundIdx = rIdx;
          break;
        }
      }
    }
    this.selectedTeeRoundIdxChange.emit(roundIdx);
  }

  private setRoundInfo(): void {
    let firstRound: RoundData;
    const rounds = this.rounds();
    if (rounds instanceof Array) {
      firstRound = rounds[0];
    } else {
      firstRound = rounds;
    }
    this.course_name = firstRound.course_name;
    this.track_name = firstRound.track_name;
    this.date_played = firstRound.date_played;
  }

  private setTeeList(): void {
    this.tees = [];
    const rounds = this.rounds();
    if (rounds instanceof Array) {
      for (const round of rounds) {
        const tee = {
          name: round.tee_name,
          gender: round.tee_gender,
          rating: round.tee_rating,
          slope: round.tee_slope,
          color: round.tee_color,
        };
        this.tees.push(tee);

        // Remove duplicate tees
        this.tees = this.tees.reduce((tees: TeeInfo[], current: TeeInfo) => {
          const teeIdx = tees.find(
            (item) => item.name === current.name && item.gender === current.gender,
          );
          if (!teeIdx) {
            return tees.concat([current]);
          }
          return tees;
        }, []);
      }
    }
  }
}

interface TeeInfo {
  name: string;
  gender: string;
  rating: number;
  slope: number;
  color?: string;
}
