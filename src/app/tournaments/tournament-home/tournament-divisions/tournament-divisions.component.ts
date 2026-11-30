import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { TournamentDivision } from 'src/app/shared/tournament.model';

@Component({
  selector: 'app-tournament-divisions',
  templateUrl: './tournament-divisions.component.html',
  styleUrl: './tournament-divisions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, TableModule],
})
export class TournamentDivisionsComponent {
  readonly divisions = input.required<TournamentDivision[]>();
}
