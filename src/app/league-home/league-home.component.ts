import {
  Component,
  computed,
  effect,
  inject,
  ChangeDetectionStrategy,
  untracked,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ButtonDirective, ButtonIcon, ButtonLabel } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';

import { SeasonsService } from '../seasons/seasons.service';
import { FlightsService } from '../flights/flights.service';
import { TournamentsService } from '../tournaments/tournaments.service';
import { AuthService } from '../auth/auth.service';
import { Season } from '../shared/season.model';
import { emailList } from '../shared/email-list';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { DashboardComponent, DashboardTab } from '../shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from '../shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from '../shared/dashboard/page-header.component';
import { PanelComponent } from '../shared/dashboard/panel.component';
import { OfficersListComponent } from '../officers/officers-list/officers-list.component';
import { OfficersPopoverComponent } from '../officers/officers-popover/officers-popover.component';
import { RulesAccordionComponent } from '../rules/rules-accordion.component';
import { PARTICIPATION_AGREEMENT, RULES_SECTIONS, RULES_UPDATED } from '../rules/rules';
import { LeagueFlightsComponent } from './league-flights.component';
import { LeagueTournamentsComponent } from './league-tournaments.component';
import { nextTournament, tournamentStatus } from './league-home';
import { HighlightQuery, HighlightScope } from 'src/app/shared/highlight.model';
import { HighlightsPanelComponent } from 'src/app/shared/highlights/highlights-panel.component';

/** The most "See all" lists: a season's worth, newest first. */
const HIGHLIGHTS_LIMIT = 100;

/**
 * League home (#396): the season's flights and tournaments on one laptop screen. Rules and
 * officers open from the header there; phones get Home, Tournaments and Rules tabs instead.
 */
@Component({
  selector: 'app-league-home',
  templateUrl: './league-home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    ButtonDirective,
    ButtonIcon,
    ButtonLabel,
    SelectModule,
    Skeleton,
    TagModule,
    SectionErrorComponent,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    OfficersListComponent,
    OfficersPopoverComponent,
    RulesAccordionComponent,
    LeagueFlightsComponent,
    LeagueTournamentsComponent,
    HighlightsPanelComponent,
  ],
})
export class LeagueHomeComponent {
  private seasonsService = inject(SeasonsService);
  private flightsService = inject(FlightsService);
  private tournamentsService = inject(TournamentsService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly tabs: DashboardTab[] = [
    { value: 'home', label: 'Home' },
    { value: 'tournaments', label: 'Tournaments' },
    { value: 'rules', label: 'Rules' },
  ];
  protected readonly today = new Date();
  protected readonly agreement = PARTICIPATION_AGREEMENT;
  protected readonly rulesUpdated = RULES_UPDATED;
  protected readonly rules = RULES_SECTIONS.filter((section) => section.group === 'rules');
  protected readonly bylaws = RULES_SECTIONS.filter((section) => section.group === 'bylaws');

  readonly seasons = this.seasonsService.seasons;

  /** The `?year=` in the URL, if any. */
  private readonly yearFromUrl = toSignal(
    this.route.queryParams.pipe(map((params) => (params['year'] ? +params['year'] : undefined))),
  );

  /** The season in the URL, or the active season when the URL names none (or an unknown one). */
  readonly selectedSeason = computed(() => {
    const seasons = this.seasons.value();
    if (!seasons) {
      return undefined;
    }
    const year = this.yearFromUrl();
    return seasons.find((s) => s.year === year) ?? this.seasonsService.activeSeason();
  });

  /** A past season: names get their year, so they aren't mistaken for this season's. */
  readonly pastSeason = computed(() => this.selectedSeason()?.is_active === false);

  protected readonly flightList = this.flightsService.list;
  /** The selected season's flights; `undefined` until they load (the list is shared by pages). */
  readonly flights = computed(() => {
    const year = this.selectedSeason()?.year;
    const flights = this.flightList.value();
    return flights && flights.every((flight) => flight.year === year) ? flights : undefined;
  });

  protected readonly tournamentList = this.tournamentsService.list;
  /** The selected season's tournaments; `undefined` until they load. */
  readonly tournaments = computed(() => {
    const year = this.selectedSeason()?.year;
    const tournaments = this.tournamentList.value();
    return tournaments && tournaments.every((t) => t.year === year) ? tournaments : undefined;
  });

  readonly next = computed(() => {
    const tournaments = this.tournaments();
    return tournaments && nextTournament(tournaments, this.today);
  });
  protected readonly nextSignupOpen = computed(() => {
    const next = this.next();
    return !!next && tournamentStatus(next, this.today) === 'signups-open';
  });

  /** The season's highlights from every flight and tournament, newest first (#479). */
  readonly highlightsQuery = computed<HighlightQuery | undefined>(() => {
    const year = this.selectedSeason()?.year;
    return year ? { year, limit: HIGHLIGHTS_LIMIT } : undefined;
  });
  /** League-wide kudos are about the season alone, and only admins write them. */
  readonly highlightsScope = computed<HighlightScope | undefined>(() => {
    const year = this.selectedSeason()?.year;
    return year ? { year } : undefined;
  });
  readonly isAdmin = computed(() => !!this.authService.user()?.is_admin);

  readonly canEditFlights = computed(() => {
    const user = this.authService.user();
    return !!(user?.is_admin || user?.edit_flights);
  });
  readonly canEditTournaments = computed(() => {
    const user = this.authService.user();
    return !!(user?.is_admin || user?.edit_tournaments);
  });

  protected readonly secretariesEmail = computed(() =>
    emailList((this.flights() ?? []).map((flight) => flight.secretary_email)),
  );
  protected readonly organizersEmail = computed(() =>
    emailList((this.tournaments() ?? []).map((tournament) => tournament.secretary_email)),
  );

  constructor() {
    this.seasonsService.getSeasons();

    // Load the season's lists when it changes (not when only the tab does)
    effect(() => {
      const year = this.selectedSeason()?.year;
      if (year !== undefined) {
        untracked(() => {
          this.flightsService.getList(year);
          this.tournamentsService.getList(year);
        });
      }
    });

    // Keep the URL on the season shown, so a link or reload comes back to it.
    effect(() => {
      const season = this.selectedSeason();
      if (season && season.year !== this.yearFromUrl()) {
        this.selectSeason(season);
      }
    });
  }

  selectSeason(season: Season): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { year: season.year },
      queryParamsHandling: 'merge',
    });
  }
}
