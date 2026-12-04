import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
  effect,
  untracked,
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

  private teamsService = inject(TeamsService);
  /** The team itself; once it arrives, the flight sections are requested. */
  readonly team = this.teamsService.flightTeam;
  readonly teamData = computed(() => this.team.value());
  readonly rounds = computed(() => {
    const team = this.team.value();
    return team && this.getTeamRounds(team);
  });

  // Each is `undefined` until its own request returns, so its section shows a skeleton.
  flightInfo: FlightInfo | undefined;
  teamStandings: FlightStandingsTeam | undefined;
  statistics: FlightStatistics | undefined;
  teamMatches: MatchSummary[] | undefined;

  private flightInfoSub: Subscription;
  private flightsService = inject(FlightsService);

  private teamStandingsSub: Subscription;
  private teamStatisticsSub: Subscription;
  private teamMatchesSub: Subscription;

  private route = inject(ActivatedRoute);

  constructor() {
    // The flight's sections can only be requested once the team says which flight it's in.
    effect(() => {
      const flightId = this.team.value()?.flight_id;
      if (flightId !== undefined) {
        untracked(() => {
          this.flightsService.getInfo(flightId);
          this.flightsService.getStandings(flightId);
          this.flightsService.getStatistics(flightId);
          this.flightsService.getMatches(flightId);
        });
      }
    });
  }

  ngOnInit(): void {
    this.flightInfoSub = this.flightsService.getInfoUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.flightInfo = result;
    });

    this.teamStandingsSub = this.flightsService.getStandingsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.teamStandings = result.teams.find((team) => team.team_id === this.teamData()?.id);
    });

    this.teamStatisticsSub = this.flightsService
      .getStatisticsUpdateListener()
      .subscribe((result) => {
        this.cdr.markForCheck();
        this.statistics = {
          flight_id: result.flight_id,
          golfers: result.golfers.filter(
            (golferStatistics) => golferStatistics.golfer_team_id === this.teamData()?.id,
          ),
        };
      });

    this.teamMatchesSub = this.flightsService.getMatchesUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.teamMatches = result.filter(
        (match) =>
          match.home_team_id === this.teamData()?.id || match.away_team_id === this.teamData()?.id,
      );
    });

    this.route.queryParams.subscribe((params) => {
      this.cdr.markForCheck();
      if (params && params.id) {
        console.log('[TeamHomeComponent] Processing route with query parameter: id=' + params.id);
        const teamId = params.id;

        this.flightInfo = undefined;
        this.teamStandings = undefined;
        this.statistics = undefined;
        this.teamMatches = undefined;

        this.teamsService.getFlightTeamData(teamId);
      }
    });
  }

  ngOnDestroy(): void {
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
