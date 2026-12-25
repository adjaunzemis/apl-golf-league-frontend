import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  LOCALE_ID,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { Tag } from 'primeng/tag';

import { AuthService } from 'src/app/auth/auth.service';
import { DivisionData } from 'src/app/shared/division.model';
import { emailList } from 'src/app/shared/email-list';
import {
  TIMEZONE,
  tournamentDetails,
  tournamentFormat,
} from 'src/app/shared/event-details/event-details';
import { EventDetailsComponent } from 'src/app/shared/event-details/event-details.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { PopoverButtonComponent } from 'src/app/shared/popover-button/popover-button.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { isSignupOpen } from 'src/app/shared/signup-window';
import { HighlightQuery, HighlightScope } from 'src/app/shared/highlight.model';
import { HighlightsPanelComponent } from 'src/app/shared/highlights/highlights-panel.component';
import { TOURNAMENT_STATUS, tournamentStatus } from 'src/app/league-home/league-home';
import { TournamentsService } from '../tournaments.service';
import { hasScores, teamRows } from './tournament-home';
import { TournamentGolferStatsComponent } from './tournament-golfer-stats/tournament-golfer-stats.component';
import { TournamentLeaderboardComponent } from './tournament-leaderboard/tournament-leaderboard.component';
import { TournamentTeamCardComponent } from './tournament-team-card/tournament-team-card.component';
import { TournamentSignedUpComponent } from './tournament-signed-up/tournament-signed-up.component';

/**
 * A tournament's page (#398), as a dashboard: the leaderboard beside the picked team's scorecard
 * and the golfer stats, with one tab each on a phone. `?team=<id>` picks the team; the leader by
 * default. Until scores are posted, it shows who has signed up and the tournament's details.
 */
@Component({
  selector: 'app-tournament-home',
  templateUrl: './tournament-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    HighlightsPanelComponent,
    ButtonDirective,
    ButtonIcon,
    ButtonLabel,
    Tag,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    PopoverButtonComponent,
    SectionErrorComponent,
    TableSkeletonComponent,
    EventDetailsComponent,
    TournamentGolferStatsComponent,
    TournamentLeaderboardComponent,
    TournamentTeamCardComponent,
    TournamentSignedUpComponent,
  ],
})
export class TournamentHomeComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly tournamentsService = inject(TournamentsService);
  private readonly authService = inject(AuthService);
  private readonly locale = inject(LOCALE_ID);

  protected readonly today = new Date();

  private readonly params = toSignal(this.route.queryParamMap);
  /** The tournament in the URL; only a change to it reloads the page (not `tab` or `team`). */
  readonly tournamentId = computed(() => Number(this.params()?.get('id')) || undefined);
  private readonly teamParam = computed(() => Number(this.params()?.get('team')) || undefined);

  // Each panel reads its own request's state, so it shows a skeleton, its data or an error.
  readonly info = this.tournamentsService.info;
  readonly divisions = this.tournamentsService.divisions;
  readonly teams = this.tournamentsService.teams;
  readonly freeAgents = this.tournamentsService.freeAgents;
  readonly standings = this.tournamentsService.standings;
  readonly statistics = this.tournamentsService.statistics;
  /** The picked team's rounds, and its score on each track from the server (#361). */
  readonly teamRounds = this.tournamentsService.teamRounds;
  readonly teamTrackRounds = this.tournamentsService.teamTrackRounds;

  readonly status = computed(() => {
    const info = this.info.value();
    return info ? tournamentStatus(info, this.today) : undefined;
  });
  /**
   * Before any scores are posted: a tournament still to come, or one whose standings have none.
   * False while that isn't known yet, so the page starts with the leaderboard's skeleton.
   */
  readonly upcoming = computed(() => {
    const status = this.status();
    if (status && status !== 'final' && status !== 'today') {
      return true;
    }
    const standings = this.standings.value();
    return !!standings && !hasScores(standings);
  });

  readonly tabs = computed<DashboardTab[]>(() =>
    this.upcoming()
      ? [
          { value: 'teams', label: 'Teams' },
          { value: 'info', label: 'Info' },
        ]
      : [
          { value: 'leaderboard', label: 'Leaderboard' },
          { value: 'scorecard', label: 'Scorecard' },
          { value: 'stats', label: 'Stats' },
          { value: 'info', label: 'Info' },
        ],
  );

  readonly title = computed(() => {
    const info = this.info.value();
    return info ? `${info.name} ${info.year}` : undefined;
  });
  readonly tag = computed(() => {
    const status = this.status();
    return status ? TOURNAMENT_STATUS[status] : undefined;
  });
  readonly date = computed(() => {
    const date = this.info.value()?.date;
    return date ? formatDate(date, 'EEE, MMM d, h:mm a', this.locale, TIMEZONE) : 'Date TBD';
  });
  readonly format = computed(() => {
    const info = this.info.value();
    return info ? tournamentFormat(info) : '';
  });
  /** "15 teams, 60 golfers", or "9 teams so far" before it's played. */
  readonly size = computed(() => {
    const info = this.info.value();
    if (!info) {
      return '';
    }
    const teams = `${info.num_teams} ${info.num_teams === 1 ? 'team' : 'teams'}`;
    if (this.upcoming()) {
      return `${teams} so far`;
    }
    const golfers = this.teams.value()?.reduce((sum, team) => sum + team.golfers.length, 0);
    return golfers === undefined ? teams : `${teams}, ${golfers} golfers`;
  });
  readonly details = computed(() => {
    const info = this.info.value();
    return info ? tournamentDetails(info, this.locale) : undefined;
  });
  readonly divisionData = computed(() => this.divisions.value() as DivisionData[] | undefined);
  readonly signupOpen = computed(() => {
    const info = this.info.value();
    return !!info && isSignupOpen(info, this.today);
  });
  /** Everyone on a team, for "Email golfers"; empty when nobody has an address (#400). */
  readonly golferEmail = computed(() =>
    emailList((this.teams.value() ?? []).flatMap((team) => team.golfers.map((g) => g.email))),
  );
  readonly secretaryEmail = computed(() => this.info.value()?.secretary_email?.toLowerCase());
  readonly canEdit = computed(() => {
    const user = this.authService.user();
    return !!(user?.is_admin || user?.edit_tournaments);
  });

  /** The tournament's highlights (#479): its aces, albatrosses and eagles, and officers' kudos. */
  readonly highlightsQuery = computed<HighlightQuery | undefined>(() => {
    const id = this.tournamentId();
    return id ? { tournament_id: id } : undefined;
  });
  readonly highlightsScope = computed<HighlightScope | undefined>(() => {
    const info = this.info.value();
    return info && info.id === this.tournamentId()
      ? { year: info.year, tournament_id: info.id }
      : undefined;
  });

  /** Each team's name by id, and the team each golfer played for. */
  readonly teamNames = computed(
    () => new Map((this.teams.value() ?? []).map((team) => [team.team_id, team.name])),
  );
  readonly teamOf = computed(
    () =>
      new Map(
        (this.teams.value() ?? []).flatMap((team) =>
          team.golfers.map((g) => [g.golfer_id, { id: team.team_id, name: team.name }] as const),
        ),
      ),
  );

  /** The team whose scorecard shows: the one in the URL, or the gross leader. */
  readonly teamId = computed(() => {
    const picked = this.teamParam();
    if (picked !== undefined) {
      return picked;
    }
    const standings = this.standings.value();
    return standings && hasScores(standings) ? teamRows(standings, 'gross')[0]?.id : undefined;
  });
  readonly teamName = computed(() => {
    const id = this.teamId();
    return id === undefined
      ? undefined
      : (this.standings.value()?.teams.find((t) => t.team_id === id)?.team_name ??
          this.teamNames().get(id));
  });
  /** The scorecard needs the tournament, the team's rounds and its score on each track. */
  readonly scorecardError = computed(
    () => this.info.error() || this.teamRounds.error() || this.teamTrackRounds.error(),
  );

  constructor() {
    effect(() => {
      const id = this.tournamentId();
      if (id !== undefined) {
        untracked(() => this.load(id));
      }
    });
    effect(() => {
      const id = this.tournamentId();
      const teamId = this.teamId();
      if (id !== undefined && teamId !== undefined) {
        untracked(() => {
          this.tournamentsService.getRoundsForTeam(teamId);
          this.tournamentsService.getTeamTrackRounds(id, teamId);
        });
      }
    });
  }

  private load(id: number): void {
    // Each request clears its panel, so it shows its skeleton until its own data arrives.
    this.tournamentsService.getInfo(id);
    this.tournamentsService.getDivisions(id);
    this.tournamentsService.getTeams(id);
    this.tournamentsService.getFreeAgents(id);
    this.tournamentsService.getStandings(id);
    this.tournamentsService.getStatistics(id);
  }

  /** Retries whichever of the scorecard's requests failed. */
  retryScorecard(): void {
    if (this.info.error()) this.info.retry();
    if (this.teamRounds.error()) this.teamRounds.retry();
    if (this.teamTrackRounds.error()) this.teamTrackRounds.retry();
  }
}
