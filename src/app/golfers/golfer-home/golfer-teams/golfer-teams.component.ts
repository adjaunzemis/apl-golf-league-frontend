import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Skeleton } from 'primeng/skeleton';
import { Tag } from 'primeng/tag';

import { FlightInfo } from 'src/app/shared/flight.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';
import { TournamentInfo } from 'src/app/shared/tournament.model';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

/** The Teams panel of the golfer page (#395): the season's teams with their course logos. */
@Component({
  selector: 'app-golfer-teams',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Skeleton, Tag, CardListSkeletonComponent, SectionErrorComponent],
  host: { class: 'block' },
  template: `
    @if (error()) {
      <app-section-error message="Couldn't load teams" (retry)="retry.emit()" />
    } @else if (teams(); as teams) {
      <ul>
        @for (team of teams; track team.team_id) {
          <li class="flex items-center gap-3 border-t border-surface px-4 py-2">
            <div class="w-10 shrink-0">
              @if (!logoLoaded(team)) {
                <p-skeleton size="2rem" />
              } @else if (getLogoUrl(team); as logo) {
                <img class="course-logo h-8 object-contain" [src]="'assets/' + logo" alt="" />
              }
            </div>
            <div class="min-w-0 flex-1">
              <a
                class="font-medium text-primary hover:underline"
                [routerLink]="getLinkRoute(team)"
                [queryParams]="{ id: getLinkId(team) }"
              >
                {{ team.team_name }}
              </a>
              <div class="text-sm text-muted-color">{{ getSubtitle(team) }}</div>
            </div>
            <p-tag
              [value]="getType(team)"
              [severity]="getType(team) === 'Flight' ? 'success' : 'info'"
            />
          </li>
        } @empty {
          <li class="px-4 pb-3 text-sm text-muted-color">No teams this season</li>
        }
      </ul>
    } @else {
      <app-card-list-skeleton [count]="2" label="Loading teams" />
    }
  `,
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
      if (flightInfo?.logo_url) {
        return flightInfo.logo_url;
      }
    }
    if (team.tournament_id) {
      const tournamentInfo = this.tournamentInfo()?.find((info) => info.id === team.tournament_id);
      if (tournamentInfo?.logo_url) {
        return tournamentInfo.logo_url;
      }
    }
    return '';
  }

  getLinkRoute(team: TeamGolferData): string {
    return team.tournament_id ? '/tournament' : '/flight-team';
  }

  getLinkId(team: TeamGolferData): number {
    return team.tournament_id ? team.tournament_id : team.team_id;
  }

  getType(team: TeamGolferData): string {
    return team.tournament_id ? 'Tournament' : 'Flight';
  }

  getSubtitle(team: TeamGolferData): string {
    return (team.tournament_id ? team.tournament_name : team.flight_name) ?? '';
  }
}
