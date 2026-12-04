import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';

import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { FlightTeamDataWithMatches } from 'src/app/shared/team.model';
import { TeamsService } from 'src/app/teams/teams.service';
import { FlightsService } from '../flights.service';
import { FlightInfo, FlightStandingsTeam, FlightStatistics } from 'src/app/shared/flight.model';
import { TeamInfoComponent } from './team-info/team-info.component';
import { TeamRosterComponent } from './team-roster/team-roster.component';
import { TeamRoundsComponent } from './team-rounds/team-rounds.component';
import { RoundData } from 'src/app/shared/round.model';
import { TeamScheduleComponent } from './team-schedule/team-schedule.component';
import { FlightStatisticsComponent } from '../flight-home/flight-statistics/flight-statistics.component';
import { MatchSummary } from 'src/app/shared/match.model';

@Component({
  selector: 'app-team-home',
  templateUrl: './team-home.component.html',
  styleUrl: './team-home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TeamInfoComponent,
    TeamRosterComponent,
    TeamRoundsComponent,
    TeamScheduleComponent,
    FlightStatisticsComponent,
  ],
})
export class TeamHomeComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);

  // Each is `undefined` until its own request returns, so its section shows a skeleton.
  teamData: FlightTeamDataWithMatches | undefined;
  rounds: RoundData[] | undefined;
  flightInfo: FlightInfo | undefined;
  teamStandings: FlightStandingsTeam | undefined;
  statistics: FlightStatistics | undefined;
  teamMatches: MatchSummary[] | undefined;

  private teamDataSub: Subscription;
  private teamsService = inject(TeamsService);

  private flightInfoSub: Subscription;
  private flightsService = inject(FlightsService);

  private teamStandingsSub: Subscription;
  private teamStatisticsSub: Subscription;
  private teamMatchesSub: Subscription;

  private route = inject(ActivatedRoute);

  ngOnInit(): void {
    this.flightInfoSub = this.flightsService.getInfoUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.flightInfo = result;
    });

    this.teamDataSub = this.teamsService.getFlightTeamDataUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      console.log(`[TeamHomeComponent] Received team data for '${result.name}'`);
      this.teamData = result;
      this.rounds = this.getTeamRounds(result);

      this.flightsService.getInfo(result.flight_id);
      this.flightsService.getStandings(result.flight_id);
      this.flightsService.getStatistics(result.flight_id);
      this.flightsService.getMatches(result.flight_id);
    });

    this.teamStandingsSub = this.flightsService.getStandingsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.teamStandings = result.teams.find((team) => team.team_id === this.teamData?.id);
    });

    this.teamStatisticsSub = this.flightsService
      .getStatisticsUpdateListener()
      .subscribe((result) => {
        this.cdr.markForCheck();
        this.statistics = {
          flight_id: result.flight_id,
          golfers: result.golfers.filter(
            (golferStatistics) => golferStatistics.golfer_team_id === this.teamData?.id,
          ),
        };
      });

    this.teamMatchesSub = this.flightsService.getMatchesUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.teamMatches = result.filter(
        (match) =>
          match.home_team_id === this.teamData?.id || match.away_team_id === this.teamData?.id,
      );
    });

    this.route.queryParams.subscribe((params) => {
      this.cdr.markForCheck();
      if (params && params.id) {
        console.log('[TeamHomeComponent] Processing route with query parameter: id=' + params.id);
        const teamId = params.id;

        this.teamData = undefined;
        this.rounds = undefined;
        this.flightInfo = undefined;
        this.teamStandings = undefined;
        this.statistics = undefined;
        this.teamMatches = undefined;

        this.teamsService.getFlightTeamData(teamId);
      }
    });
  }

  ngOnDestroy(): void {
    this.teamDataSub.unsubscribe();
    this.flightInfoSub.unsubscribe();
    this.teamStandingsSub.unsubscribe();
    this.teamStatisticsSub.unsubscribe();
    this.teamMatchesSub.unsubscribe();
  }

  private getTeamRounds(teamData: FlightTeamDataWithMatches): RoundData[] {
    return teamData.matches.flatMap((match) =>
      match.rounds.filter((round) => round.team_id === teamData.id),
    );
  }
}
