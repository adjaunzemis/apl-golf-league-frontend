import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  LOCALE_ID,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { Drawer } from 'primeng/drawer';
import { Tag } from 'primeng/tag';

import { AuthService } from 'src/app/auth/auth.service';
import { DivisionData } from 'src/app/shared/division.model';
import { emailList } from 'src/app/shared/email-list';
import { flightDetails } from 'src/app/shared/event-details/event-details';
import { EventDetailsComponent } from 'src/app/shared/event-details/event-details.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { PopoverButtonComponent } from 'src/app/shared/popover-button/popover-button.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { isSignupOpen } from 'src/app/shared/signup-window';
import { flightSchedule } from 'src/app/league-home/league-home';
import { HighlightQuery, HighlightScope } from 'src/app/shared/highlight.model';
import { HighlightsPanelComponent } from 'src/app/shared/highlights/highlights-panel.component';
import { FlightsService } from '../flights.service';
import { HighlightsService } from 'src/app/highlights/highlights.service';
import { FlightMatchesComponent, MatchesView } from './flight-matches/flight-matches.component';
import { PlayoffBracketComponent } from './playoff-bracket/playoff-bracket.component';
import { PlayoffSeedsComponent } from './playoff-bracket/playoff-seeds.component';
import { playoffBracket } from './playoff-bracket/playoff-bracket';
import { currentWeek } from './flight-home';
import { FlightStandingsComponent } from './flight-standings/flight-standings.component';
import { FlightStatisticsComponent } from './flight-statistics/flight-statistics.component';
import { FlightSubstitutesComponent } from './flight-substitutes/flight-substitutes.component';
import { MatchScorecardDrawerComponent } from './match-scorecard-drawer/match-scorecard-drawer.component';

/**
 * A flight's page (#393), as a dashboard: matches and golfer stats beside the standings, with one
 * tab each on a phone. `?match=<id>` opens that match's scorecard in a drawer.
 */
@Component({
  selector: 'app-flight-home',
  templateUrl: './flight-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    ButtonDirective,
    ButtonIcon,
    ButtonLabel,
    Drawer,
    Tag,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    PopoverButtonComponent,
    SectionErrorComponent,
    EventDetailsComponent,
    FlightMatchesComponent,
    FlightStandingsComponent,
    FlightStatisticsComponent,
    FlightSubstitutesComponent,
    MatchScorecardDrawerComponent,
    PlayoffBracketComponent,
    PlayoffSeedsComponent,
    HighlightsPanelComponent,
  ],
})
export class FlightHomeComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly flightsService = inject(FlightsService);
  private readonly authService = inject(AuthService);
  private readonly highlightsService = inject(HighlightsService);
  private readonly locale = inject(LOCALE_ID);

  protected readonly today = new Date();

  /**
   * Playoff flights have no standings (#417 adds a bracket). False until known. Until backend
   * #486 deploys, flights have no `is_playoff`, so a playoff flight is the one named so.
   */
  readonly isPlayoff = computed(() => {
    const info = this.info.value();
    return !!(info?.is_playoff ?? info?.name.toLowerCase().includes('playoff'));
  });

  /** A playoff flight leads with its bracket, in place of the standings (#417). */
  readonly tabs = computed<DashboardTab[]>(() => [
    ...(this.isPlayoff()
      ? [
          { value: 'bracket', label: 'Bracket' },
          { value: 'matches', label: 'Matches' },
        ]
      : [
          { value: 'matches', label: 'Matches' },
          { value: 'standings', label: 'Standings' },
        ]),
    { value: 'stats', label: 'Stats' },
    { value: 'info', label: 'Info' },
  ]);

  private readonly params = toSignal(this.route.queryParamMap);
  /** The flight in the URL; only a change to it reloads the page (not `tab` or `match`). */
  readonly flightId = computed(() => Number(this.params()?.get('id')) || undefined);
  /** The match whose scorecard is open. */
  readonly openMatchId = computed(() => Number(this.params()?.get('match')) || undefined);

  // Each panel reads its own request's state, so it shows a skeleton, its data or an error.
  readonly info = this.flightsService.info;
  readonly divisions = this.flightsService.divisions;
  readonly teams = this.flightsService.teams;
  readonly substitutes = this.flightsService.substitutes;
  readonly standings = this.flightsService.standings;
  readonly statistics = this.flightsService.statistics;
  readonly matches = this.flightsService.matches;

  readonly substitutesOpen = signal(false);
  readonly matchesView = signal<MatchesView>('week');
  readonly season = computed(() => this.matchesView() === 'season');

  /** The matches need both the flight's info (weeks, dates) and its schedule. */
  readonly matchesError = computed(() => this.info.error() || this.matches.error());

  readonly title = computed(() => {
    const info = this.info.value();
    return info ? `${info.name} ${info.year}` : undefined;
  });
  /** "Week 7 of 16", or for playoffs the round being played, e.g. "Semifinals". */
  readonly schedule = computed(() => {
    const info = this.info.value();
    if (!info) {
      return '';
    }
    if (this.isPlayoff()) {
      const week = currentWeek(info, this.today);
      return this.rounds()?.find((round) => round.week === week)?.name ?? '';
    }
    return flightSchedule(info, this.today, this.locale);
  });
  /** A playoff's rounds, once the flight and its matches have loaded. */
  private readonly rounds = computed(() => {
    const info = this.info.value();
    const matches = this.matches.value();
    return this.isPlayoff() && info && matches ? playoffBracket(info, matches) : undefined;
  });
  /** Each week's round name, for the matches panel. */
  readonly roundNames = computed(() => {
    const names: string[] = [];
    for (const round of this.rounds() ?? []) {
      names[round.week - 1] = round.name;
    }
    return names;
  });
  readonly details = computed(() => {
    const info = this.info.value();
    return info ? flightDetails(info, this.locale) : undefined;
  });
  readonly divisionData = computed(() => this.divisions.value() as DivisionData[] | undefined);
  readonly signupOpen = computed(() => {
    const info = this.info.value();
    return !!info && isSignupOpen(info, this.today);
  });
  readonly canEdit = computed(() => {
    const user = this.authService.user();
    return !!(user?.is_admin || user?.edit_flights);
  });

  /** The flight's highlights (#479), and what an officer's kudos are about. */
  readonly highlightsQuery = computed<HighlightQuery | undefined>(() => {
    const id = this.flightId();
    return id ? { flight_id: id } : undefined;
  });
  readonly highlightsScope = computed<HighlightScope | undefined>(() => {
    const info = this.info.value();
    return info && info.id === this.flightId()
      ? { year: info.year, flight_id: info.id }
      : undefined;
  });

  /** Everyone on a team, for "Email flight"; empty when nobody has an address (#400). */
  readonly flightEmail = computed(() =>
    emailList((this.teams.value() ?? []).flatMap((team) => team.golfers.map((g) => g.email))),
  );
  readonly secretaryEmail = computed(() => this.info.value()?.secretary_email?.toLowerCase());

  /** Each team's seed, for the bracket (backend #486). */
  readonly seeds = computed(
    () =>
      new Map(
        (this.teams.value() ?? []).flatMap((team) =>
          team.seed ? [[team.team_id, team.seed] as const] : [],
        ),
      ),
  );
  readonly seedsOpen = signal(false);

  /** Team names for the stats' Team column and filter. */
  readonly teamNames = computed(() =>
    (this.teams.value() ?? []).map((team) => ({ id: team.team_id, name: team.name })),
  );

  constructor() {
    effect(() => {
      const id = this.flightId();
      if (id !== undefined) {
        untracked(() => this.load(id));
      }
    });
  }

  private load(id: number): void {
    // Each request clears its panel, so it shows its skeleton until its own data arrives.
    this.flightsService.getInfo(id);
    this.flightsService.getDivisions(id);
    this.flightsService.getTeams(id);
    this.flightsService.getSubstitutes(id);
    this.flightsService.getStandings(id);
    this.flightsService.getStatistics(id);
    this.flightsService.getMatches(id);
  }

  /** New seeds show in the bracket, and can make or undo an upset highlight (backend #487). */
  seedsSaved(): void {
    const id = this.flightId();
    if (id !== undefined) {
      this.flightsService.getTeams(id, { keepValue: true });
    }
    this.highlightsService.refresh();
  }

  /** Retries whichever of the matches' two requests failed. */
  retryMatches(): void {
    if (this.info.error()) this.info.retry();
    if (this.matches.error()) this.matches.retry();
  }

  closeScorecard(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { match: null },
      queryParamsHandling: 'merge',
    });
  }
}
