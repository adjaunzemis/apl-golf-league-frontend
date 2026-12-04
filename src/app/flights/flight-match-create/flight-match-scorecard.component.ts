import { Component, ChangeDetectionStrategy } from '@angular/core';

import { FlightMatchCreateComponent } from './flight-match-create.component';
import { Bind } from 'primeng/bind';
import { Card } from 'primeng/card';
import { Button } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { DatePicker } from 'primeng/datepicker';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { NgClass, SlicePipe, DecimalPipe } from '@angular/common';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { Skeleton } from 'primeng/skeleton';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-flight-match-scorecard',
  templateUrl: './flight-match-create.component.html',
  styleUrl: './flight-match-create.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Bind,
    Card,
    Button,
    Dialog,
    DatePicker,
    FormsModule,
    Select,
    NgClass,
    ScorecardTitleLineComponent,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    Skeleton,
    SlicePipe,
    DecimalPipe,
    SectionErrorComponent,
  ],
})
export class FlightMatchScorecardComponent extends FlightMatchCreateComponent {
  editMode = false;
}
