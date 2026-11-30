import { Component, Input, ChangeDetectionStrategy, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';

import { FlightInfo, FlightStandingsTeam } from 'src/app/shared/flight.model';
import { TeamData } from 'src/app/shared/team.model';

@Component({
  selector: 'app-team-info',
  templateUrl: './team-info.component.html',
  styleUrl: './team-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, CardModule],
})
export class TeamInfoComponent {
  readonly flightInfo = input.required<FlightInfo>();
  readonly teamData = input.required<TeamData>();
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
