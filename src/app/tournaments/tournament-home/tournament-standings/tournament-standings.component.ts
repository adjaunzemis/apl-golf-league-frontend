import { Component, Input, ChangeDetectionStrategy, output, input } from '@angular/core';

import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';

import { TournamentStandings, TournamentStandingsTeam } from 'src/app/shared/tournament.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-tournament-standings',
  templateUrl: './tournament-standings.component.html',
  styleUrl: './tournament-standings.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardModule, TableModule, TabsModule, TableSkeletonComponent, SectionErrorComponent],
})
export class TournamentStandingsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  @Input() standings: TournamentStandings | undefined;
  readonly teamSelected = output<number>();

  selectedTeam: TournamentStandingsTeam;

  onTeamSelected() {
    this.teamSelected.emit(this.selectedTeam.team_id);
  }
}
