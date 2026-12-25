import { ChangeDetectionStrategy, Component } from '@angular/core';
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
import { ScorecardModeComponent } from 'src/app/scorecards/scorecard-mode.component';

/**
 * Print a match scorecard (#409): pick the match, golfers and tees, and the card fills in beside
 * them, with each golfer's handicap and strokes from the server's match preview. The printed card
 * is the same as the score entry page's. "Any golfers" switches to `AnyGolferScorecardComponent`.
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
    ScorecardModeComponent,
  ],
})
export class FlightMatchScorecardComponent extends FlightMatchCreateComponent {
  editMode = false;

  protected readonly tabs: DashboardTab[] = [
    { value: 'match', label: 'Match' },
    { value: 'card', label: 'Card' },
  ];
  /** "Fairway Hills, Front", the card panel's title. */
  get cardTitle(): string {
    return this.selectedCourse && this.selectedTrack
      ? `${this.selectedCourse.name}, ${this.selectedTrack.name}`
      : 'Scorecard';
  }
}
