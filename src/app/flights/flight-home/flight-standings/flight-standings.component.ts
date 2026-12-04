import { Component, inject, Input, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { FlightStandings, FlightStandingsTeam } from 'src/app/shared/flight.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

@Component({
  selector: 'app-flight-standings',
  templateUrl: './flight-standings.component.html',
  styleUrl: './flight-standings.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, TableModule, TableSkeletonComponent],
})
export class FlightStandingsComponent {
  /** `undefined` while loading. */
  @Input() standings: FlightStandings | undefined;

  selectedTeam: FlightStandingsTeam;

  private router = inject(Router);

  onTeamSelected(): void {
    if (this.selectedTeam.team_id) {
      this.router.navigate(['/flight-team'], {
        queryParams: { id: this.selectedTeam.team_id },
      });
    }
  }
}
