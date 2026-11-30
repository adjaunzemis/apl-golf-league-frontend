import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

import { RoundSummary } from '../../shared/round.model';

@Component({
  selector: 'app-scoring-record',
  templateUrl: './scoring-record.component.html',
  styleUrls: ['./scoring-record.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false,
})
export class ScoringRecordComponent {
  @Input() activeRounds: RoundSummary[] | undefined;
  @Input() pendingRounds: RoundSummary[] | undefined;
}
