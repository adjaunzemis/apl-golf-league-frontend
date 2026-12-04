import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';

import { TeamGolferData } from 'src/app/shared/golfer.model';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import { FlightInfo } from 'src/app/shared/flight.model';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-golfer-teams',
  templateUrl: './golfer-teams.component.html',
  styleUrl: './golfer-teams.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    FormsModule,
    RouterModule,
    CardModule,
    DataViewModule,
    SkeletonModule,
    TagModule,
    CardListSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class GolferTeamsComponent {
  /** `undefined` while loading. */
  readonly teams = input<TeamGolferData[]>();
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();
  /** Flight and tournament lists, used only for team logos; `undefined` while loading. */
  readonly flightInfo = input<FlightInfo[]>();
  readonly tournamentInfo = input<TournamentInfo[]>();

  /** Whether the logo for this team can be shown yet. */
  logoLoaded(team: TeamGolferData): boolean {
    return team.tournament_id ? !!this.tournamentInfo() : !!this.flightInfo();
  }

  getLogoUrl(team: TeamGolferData): string {
    if (team.flight_id) {
      const flightInfo = this.flightInfo()?.find((info) => info.id === team.flight_id);
      if (flightInfo && flightInfo.logo_url) {
        return flightInfo.logo_url;
      }
    }
    if (team.tournament_id) {
      const tournamentInfo = this.tournamentInfo()?.find((info) => info.id === team.tournament_id);
      if (tournamentInfo && tournamentInfo.logo_url) {
        return tournamentInfo.logo_url;
      }
    }
    return '';
  }

  getLinkRoute(team: TeamGolferData): string {
    if (team.tournament_id) {
      return '/tournament';
    }
    return '/flight-team';
  }

  getLinkId(team: TeamGolferData): number {
    if (team.tournament_id) {
      return team.tournament_id;
    }
    return team.team_id;
  }

  getType(team: TeamGolferData): string {
    if (team.tournament_id) {
      return 'Tournament';
    }
    return 'Flight';
  }

  getSubtitle(team: TeamGolferData): string {
    if (team.tournament_id) {
      return `${team.tournament_name} (${team.year})`;
    }
    return `${team.flight_name} (${team.year})`;
  }
}
