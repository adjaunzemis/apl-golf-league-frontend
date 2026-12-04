import { Component, Input, ChangeDetectionStrategy, computed, input } from '@angular/core';
import { DecimalPipe, LowerCasePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';

import { FlightInfo, FlightStandingsTeam } from 'src/app/shared/flight.model';
import { TeamData } from 'src/app/shared/team.model';

@Component({
  selector: 'app-team-info',
  templateUrl: './team-info.component.html',
  styleUrl: './team-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, LowerCasePipe, RouterModule, CardModule, SkeletonModule],
})
export class TeamInfoComponent {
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
  @Input() teamStandings: FlightStandingsTeam | undefined;

  getCaptainName(): string | undefined {
    const captain = this.teamData()?.golfers?.find((golfer) => golfer.role === 'Captain');
    return captain?.golfer_name;
  }

  getCaptainEmail(): string | undefined {
    const captain = this.teamData()?.golfers?.find((golfer) => golfer.role === 'Captain');
    return captain?.golfer_email;
  }
}
