import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { DecimalPipe, LowerCasePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';

import { FlightInfo, FlightStandingsTeam } from 'src/app/shared/flight.model';
import { TeamData } from 'src/app/shared/team.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-team-info',
  templateUrl: './team-info.component.html',
  styleUrl: './team-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    LowerCasePipe,
    RouterModule,
    CardModule,
    SkeletonModule,
    SectionErrorComponent,
  ],
})
export class TeamInfoComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly flightInfo = input<FlightInfo>();
  /** `undefined` while loading. */
  readonly teamData = input<TeamData>();

  /** Flight and team together, once both have loaded. */
  readonly loaded = computed(() => {
    const flight = this.flightInfo();
    const team = this.teamData();
    return flight && team ? { flight, team } : undefined;
  });
  /** `undefined` until the standings load (or if the team has none). */
  readonly teamStandings = input<FlightStandingsTeam>();

  getCaptainName(): string | undefined {
    const captain = this.teamData()?.golfers?.find((golfer) => golfer.role === 'Captain');
    return captain?.golfer_name;
  }

  getCaptainEmail(): string | undefined {
    const captain = this.teamData()?.golfers?.find((golfer) => golfer.role === 'Captain');
    return captain?.golfer_email;
  }
}
