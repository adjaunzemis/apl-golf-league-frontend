import {
  Component,
  inject,
  OnInit,
  ChangeDetectionStrategy,
  computed,
  effect,
  untracked,
} from '@angular/core';

import { ActivatedRoute } from '@angular/router';

import { FlightTeamDataWithMatches } from 'src/app/shared/team.model';
import { TeamsService } from 'src/app/teams/teams.service';
import { FlightsService } from '../flights.service';
import { FlightStatistics } from 'src/app/shared/flight.model';
import { TeamInfoComponent } from './team-info/team-info.component';
import { TeamRosterComponent } from './team-roster/team-roster.component';
import { TeamRoundsComponent } from './team-rounds/team-rounds.component';
import { RoundData } from 'src/app/shared/round.model';
import { TeamScheduleComponent } from './team-schedule/team-schedule.component';
import { FlightStatisticsComponent } from '../flight-home/flight-statistics/flight-statistics.component';
import { MatchSummary } from 'src/app/shared/match.model';
import { retryFailed } from 'src/app/shared/request-state';

import { LoggerService } from 'src/app/shared/logger.service';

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
export class TeamHomeComponent implements OnInit {
  private log = inject(LoggerService).scoped('TeamHomeComponent');
  private teamsService = inject(TeamsService);
  /** The team itself; once it arrives, the flight sections are requested. */
  readonly team = this.teamsService.flightTeam;
  readonly teamData = computed(() => this.team.value());
  readonly rounds = computed(() => {
    const team = this.team.value();
    return team && this.getTeamRounds(team);
  });

  private flightsService = inject(FlightsService);
  private route = inject(ActivatedRoute);

  // The team's flight, its standings, statistics and matches: each narrowed to this team, and
  // `undefined` (skeleton) until both the team and that flight section have loaded.
  private readonly flightInfoState = this.flightsService.info;
  private readonly standingsState = this.flightsService.standings;
  private readonly statisticsState = this.flightsService.statistics;
  private readonly matchesState = this.flightsService.matches;

  readonly flightInfo = computed(() =>
    this.teamData() ? this.flightInfoState.value() : undefined,
  );
  readonly teamStandings = computed(() => {
    const team = this.teamData();
    return team && this.standingsState.value()?.teams.find((t) => t.team_id === team.id);
  });
  readonly statistics = computed<FlightStatistics | undefined>(() => {
    const team = this.teamData();
    const statistics = this.statisticsState.value();
    return (
      team &&
      statistics && {
        flight_id: statistics.flight_id,
        golfers: statistics.golfers.filter((golfer) => golfer.golfer_team_id === team.id),
      }
    );
  });
  readonly teamMatches = computed<MatchSummary[] | undefined>(() => {
    const team = this.teamData();
    const matches = this.matchesState.value();
    return (
      team &&
      matches?.filter((match) => match.home_team_id === team.id || match.away_team_id === team.id)
    );
  });

  // A card fails if the team or any flight section it needs fails; Retry re-runs just those.
  readonly infoError = computed(() => this.team.error() || this.flightInfoState.error());
  readonly scheduleError = computed(
    () => this.team.error() || this.flightInfoState.error() || this.matchesState.error(),
  );
  readonly statisticsError = computed(() => this.team.error() || this.statisticsState.error());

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
    this.route.queryParams.subscribe((params) => {
      if (params && params.id) {
        this.log.debug('Processing route with query parameter: id=' + params.id);
        this.teamsService.getFlightTeamData(params.id);
      }
    });
  }

  retryInfo(): void {
    retryFailed(this.team, this.flightInfoState);
  }

  retrySchedule(): void {
    retryFailed(this.team, this.flightInfoState, this.matchesState);
  }

  retryStatistics(): void {
    retryFailed(this.team, this.statisticsState);
  }

  private getTeamRounds(teamData: FlightTeamDataWithMatches): RoundData[] {
    return teamData.matches.flatMap((match) =>
      match.rounds.filter((round) => round.team_id === teamData.id),
    );
  }
}
