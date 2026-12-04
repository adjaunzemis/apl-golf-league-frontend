import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { TournamentDivision } from 'src/app/shared/tournament.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

@Component({
  selector: 'app-tournament-divisions',
  templateUrl: './tournament-divisions.component.html',
  styleUrl: './tournament-divisions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, TableModule, TableSkeletonComponent],
})
export class TournamentDivisionsComponent {
  /** `undefined` while loading. */
  readonly divisions = input<TournamentDivision[]>();
}
