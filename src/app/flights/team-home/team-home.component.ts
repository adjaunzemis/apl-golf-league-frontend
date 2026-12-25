import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonDirective, ButtonLabel } from 'primeng/button';

import { TeamsService } from 'src/app/teams/teams.service';
import { FlightsService } from '../flights.service';
import { FlightStatistics } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { RoundData } from 'src/app/shared/round.model';
import { retryFailed } from 'src/app/shared/request-state';
import { emailList } from 'src/app/shared/email-list';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { FlightStatisticsComponent } from '../flight-home/flight-statistics/flight-statistics.component';
import { MatchScorecardDrawerComponent } from '../flight-home/match-scorecard-drawer/match-scorecard-drawer.component';
import { teamSeason } from '../flight-home/flight-home';
import { matchResult, TeamScheduleComponent } from './team-schedule/team-schedule.component';
import { TeamRoundsComponent } from './team-rounds/team-rounds.component';
import { AuthService } from 'src/app/auth/auth.service';
import { HighlightQuery, HighlightScope } from 'src/app/shared/highlight.model';
import { HighlightsPanelComponent } from 'src/app/shared/highlights/highlights-panel.component';

/**
 * A flight team's page (#394): its season, roster with stats, and rounds. The team loads first
 * and says which flight it's in; the flight's info, standings, statistics and matches follow.
 */
@Component({
  selector: 'app-team-home',
  templateUrl: './team-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    NgTemplateOutlet,
    RouterLink,
    ButtonDirective,
    ButtonLabel,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    SectionErrorComponent,
    FlightStatisticsComponent,
    MatchScorecardDrawerComponent,
    TeamScheduleComponent,
    TeamRoundsComponent,
    HighlightsPanelComponent,
  ],
})
export class TeamHomeComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly teamsService = inject(TeamsService);
  private readonly flightsService = inject(FlightsService);
  private readonly authService = inject(AuthService);

  protected readonly today = new Date();

  readonly tabs: DashboardTab[] = [
    { value: 'schedule', label: 'Schedule' },
    { value: 'roster', label: 'Roster' },
    { value: 'rounds', label: 'Rounds' },
    { value: 'info', label: 'Info' },
  ];

  private readonly params = toSignal(this.route.queryParamMap);
  /** The team in the URL; only a change to it reloads the page (not `tab` or `match`). */
  readonly teamId = computed(() => Number(this.params()?.get('id')) || undefined);
  /** The match whose scorecard is open. */
  readonly openMatchId = computed(() => Number(this.params()?.get('match')) || undefined);

  /** The team itself; once it arrives, the flight sections are requested. */
  readonly team = this.teamsService.flightTeam;
  private readonly flightInfoState = this.flightsService.info;
  private readonly standingsState = this.flightsService.standings;
  private readonly statisticsState = this.flightsService.statistics;
  private readonly matchesState = this.flightsService.matches;

  /** The team's highlights (#479); kudos about it are the flight's, for flight officers. */
  readonly highlightsQuery = computed<HighlightQuery | undefined>(() => {
    const id = this.teamId();
    return id ? { team_id: id } : undefined;
  });
  readonly highlightsScope = computed<HighlightScope | undefined>(() => {
    const team = this.teamData();
    const info = this.flightInfo();
    return team && info ? { year: info.year, flight_id: info.id, team_id: team.id } : undefined;
  });
  readonly canEdit = computed(() => {
    const user = this.authService.user();
    return !!(user?.is_admin || user?.edit_flights);
  });

  /** The team, once the one asked for has loaded (not another page's). */
  readonly teamData = computed(() => {
    const team = this.team.value();
    return team && team.id === this.teamId() ? team : undefined;
  });

  // The team's flight, its standings, statistics and matches: each narrowed to this team, and
  // `undefined` (skeleton) until both the team and that flight section have loaded.
  readonly flightInfo = computed(() => {
    const info = this.flightInfoState.value();
    return info && info.id === this.teamData()?.flight_id ? info : undefined;
  });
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
  readonly rounds = computed<RoundData[] | undefined>(() => {
    const team = this.teamData();
    return team?.matches.flatMap((match) => match.rounds.filter((r) => r.team_id === team.id));
  });

  /** Wins, losses and ties so far; `undefined` until the matches load. */
  readonly record = computed(() => {
    const team = this.teamData();
    const info = this.flightInfo();
    const matches = this.teamMatches();
    if (!team || !info || !matches) {
      return undefined;
    }
    const results = teamSeason(matches, team.id, info.weeks).map((week) => matchResult(week.score));
    const count = (result: string) => results.filter((r) => r === result).length;
    const [won, lost, tied] = [count('W'), count('L'), count('T')];
    return { text: `${won}-${lost}-${tied}`, matches: won + lost + tied };
  });

  readonly captain = computed(() =>
    this.teamData()?.golfers.find((golfer) => golfer.role === 'Captain'),
  );
  /** The team's addresses for "Email team"; empty when nobody has one (#400). */
  readonly teamEmail = computed(() =>
    emailList((this.teamData()?.golfers ?? []).map((golfer) => golfer.golfer_email)),
  );
  readonly flightName = computed(() => {
    const info = this.flightInfo();
    return info && `${info.name} ${info.year}`;
  });

  // A panel fails if the team or any flight section it needs fails; Retry re-runs just those.
  readonly infoError = computed(() => this.team.error() || this.flightInfoState.error());
  readonly scheduleError = computed(
    () => this.team.error() || this.flightInfoState.error() || this.matchesState.error(),
  );
  readonly statisticsError = computed(() => this.team.error() || this.statisticsState.error());

  constructor() {
    effect(() => {
      const id = this.teamId();
      if (id !== undefined) {
        untracked(() => this.teamsService.getFlightTeamData(id));
      }
    });
    // The flight's sections can only be requested once the team says which flight it's in.
    effect(() => {
      const flightId = this.teamData()?.flight_id;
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

  retryInfo(): void {
    retryFailed(this.team, this.flightInfoState);
  }

  retrySchedule(): void {
    retryFailed(this.team, this.flightInfoState, this.matchesState);
  }

  retryStatistics(): void {
    retryFailed(this.team, this.statisticsState);
  }

  closeScorecard(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { match: null },
      queryParamsHandling: 'merge',
    });
  }
}
