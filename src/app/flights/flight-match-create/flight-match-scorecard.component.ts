import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DoCheck,
  inject,
} from '@angular/core';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { Button } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { Popover } from 'primeng/popover';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';

import { FlightMatchCreateComponent } from './flight-match-create.component';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { RoundData } from 'src/app/shared/round.model';
import { TeamData } from 'src/app/shared/team.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';
import { Tee } from 'src/app/shared/tee.model';

/** A golfer's place on the card: team 1 or 2, golfer 1 or 2. */
export interface GolferSlot {
  team: 1 | 2;
  golfer: 1 | 2;
}

const SLOTS: Record<1 | 2, GolferSlot[]> = {
  1: [
    { team: 1, golfer: 1 },
    { team: 1, golfer: 2 },
  ],
  2: [
    { team: 2, golfer: 1 },
    { team: 2, golfer: 2 },
  ],
};

/**
 * Print a match scorecard (#409): pick the match, golfers and tees, and the card fills in beside
 * them, with each golfer's handicap and strokes from the server's match preview. The printed card
 * is the same as the score entry page's.
 */
@Component({
  selector: 'app-flight-match-scorecard',
  templateUrl: './flight-match-scorecard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Button,
    DatePicker,
    FormsModule,
    Popover,
    Select,
    NgClass,
    NgTemplateOutlet,
    ScorecardTitleLineComponent,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    Skeleton,
    SectionErrorComponent,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
  ],
})
export class FlightMatchScorecardComponent extends FlightMatchCreateComponent implements DoCheck {
  editMode = false;

  protected readonly tabs: DashboardTab[] = [
    { value: 'match', label: 'Match' },
    { value: 'card', label: 'Card' },
  ];
  protected readonly slots = SLOTS;
  protected readonly teamNums = [1, 2] as const;

  private readonly changes = inject(ChangeDetectorRef);
  /** The choices the card was last drawn for; empty while something is missing. */
  private cardKey = '';

  /**
   * There's no Generate button: whenever the choices change, redraw the card, or clear it while
   * something is missing.
   */
  ngDoCheck(): void {
    const key = this.checkValidSelections() ? this.choicesKey() : '';
    if (key === this.cardKey) {
      return;
    }
    this.cardKey = key;
    // After this check: drawing the card asks the server for its strokes
    queueMicrotask(() => {
      if (key) {
        this.createMatchRounds();
      } else {
        this.clearMatchRounds();
      }
      this.changes.markForCheck();
    });
  }

  private choicesKey(): string {
    const golfers = [1, 2].flatMap((team) =>
      [1, 2].map((golfer) => {
        const slot = { team, golfer } as GolferSlot;
        return `${this.golfer(slot)?.golfer_id}:${this.tee(slot)?.id}`;
      }),
    );
    return [
      this.selectedCourse?.id,
      this.selectedTrack?.id,
      new Date(this.selectedDate).getTime(),
      this.selectedTeam1?.id,
      this.selectedTeam2?.id,
      ...golfers,
    ].join('|');
  }

  /** Whether the card has every golfer's round. */
  get cardReady(): boolean {
    return !!(
      this.team1Golfer1Round &&
      this.team1Golfer2Round &&
      this.team2Golfer1Round &&
      this.team2Golfer2Round
    );
  }

  team(team: 1 | 2): TeamData | null {
    return team === 1 ? this.selectedTeam1 : this.selectedTeam2;
  }

  golfer({ team, golfer }: GolferSlot): TeamGolferData | null {
    if (team === 1) {
      return golfer === 1 ? this.selectedTeam1Golfer1 : this.selectedTeam1Golfer2;
    }
    return golfer === 1 ? this.selectedTeam2Golfer1 : this.selectedTeam2Golfer2;
  }

  tee({ team, golfer }: GolferSlot): Tee | null {
    if (team === 1) {
      return golfer === 1 ? this.selectedTeam1Golfer1Tee : this.selectedTeam1Golfer2Tee;
    }
    return golfer === 1 ? this.selectedTeam2Golfer1Tee : this.selectedTeam2Golfer2Tee;
  }

  round({ team, golfer }: GolferSlot): RoundData | null {
    if (team === 1) {
      return golfer === 1 ? this.team1Golfer1Round : this.team1Golfer2Round;
    }
    return golfer === 1 ? this.team2Golfer1Round : this.team2Golfer2Round;
  }

  /** The playing handicap the server gave this golfer, once the card is drawn. */
  handicap(slot: GolferSlot): number | undefined {
    return this.round(slot)?.golfer_playing_handicap;
  }

  /** "Fairway Hills, Front", the card panel's title. */
  get cardTitle(): string {
    return this.selectedCourse && this.selectedTrack
      ? `${this.selectedCourse.name}, ${this.selectedTrack.name}`
      : 'Scorecard';
  }
}
