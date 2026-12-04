import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { TournamentDivision } from 'src/app/shared/tournament.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-tournament-divisions',
  templateUrl: './tournament-divisions.component.html',
  styleUrl: './tournament-divisions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, TableModule, TableSkeletonComponent, SectionErrorComponent],
})
export class TournamentDivisionsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly divisions = input<TournamentDivision[]>();
}
