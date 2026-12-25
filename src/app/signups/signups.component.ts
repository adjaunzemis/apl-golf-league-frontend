import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Button, ButtonDirective } from 'primeng/button';
import { DialogService } from 'primeng/dynamicdialog';
import { Message } from 'primeng/message';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';

import { AuthService } from '../auth/auth.service';
import { FlightsService } from '../flights/flights.service';
import { TournamentsService } from '../tournaments/tournaments.service';
import { SeasonsService } from '../seasons/seasons.service';
import { GolfersService } from '../golfers/golfers.service';
import { GolferRegistrationService } from '../golfers/golfer-registration.service';
import { FlightInfo } from '../shared/flight.model';
import { TournamentInfo } from '../shared/tournament.model';
import { DivisionData } from '../shared/division.model';
import { DashboardComponent } from '../shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from '../shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from '../shared/dashboard/page-header.component';
import { PanelComponent } from '../shared/dashboard/panel.component';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { PopoverButtonComponent } from '../shared/popover-button/popover-button.component';
import { EventDetailsComponent } from '../shared/event-details/event-details.component';
import { flightDetails, tournamentDetails } from '../shared/event-details/event-details';
import { SignupEventsComponent } from './signup-events.component';
import { SignupRosterComponent } from './signup-roster.component';
import { TeamFormComponent } from './team-form.component';
import { GolferSignupFormComponent } from './golfer-signup-form.component';
import {
  JoinMode,
  SignupGolfer,
  SignupKind,
  SignupTarget,
  SignupTeam,
  flightEvent,
  signupParams,
  signupRequest,
  tournamentEvent,
} from './signups';

const byDate = (a: TournamentInfo, b: TournamentInfo) =>
  (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity);

/**
 * Flight and tournament sign-ups on one page (#397). Pick an event, choose how to join (a team,
 * a free agent or a flight substitute), and see who has signed up. The URL names the event
 * (`?flight=<id>` or `?tournament=<id>`), so a link opens its form; `?type=flights` or
 * `?type=tournaments` shows a list. On a phone the list and the form are separate steps.
 */
@Component({
  selector: 'app-signups',
  templateUrl: './signups.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DialogService, GolferRegistrationService],
  imports: [
    FormsModule,
    RouterLink,
    Button,
    ButtonDirective,
    Message,
    SelectButton,
    Skeleton,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    SectionErrorComponent,
    PopoverButtonComponent,
    EventDetailsComponent,
    SignupEventsComponent,
    SignupRosterComponent,
    TeamFormComponent,
    GolferSignupFormComponent,
  ],
})
export class SignupsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private locale = inject(LOCALE_ID);
  private flightsService = inject(FlightsService);
  private tournamentsService = inject(TournamentsService);
  private seasonsService = inject(SeasonsService);
  private golfersService = inject(GolfersService);
  private authService = inject(AuthService);
  private golferRegistration = inject(GolferRegistrationService);

  private readonly now = new Date();
  private readonly params = toSignal(this.route.queryParams, { initialValue: {} });
  private readonly request = computed(() => signupRequest(this.params()));
  readonly kind = computed(() => this.request().kind);
  readonly requestedId = computed(() => this.request().id);
  readonly noun = computed(() => this.kind());

  readonly kindOptions: { label: string; value: SignupKind }[] = [
    { label: 'Tournaments', value: 'tournament' },
    { label: 'Flights', value: 'flight' },
  ];

  readonly seasons = this.seasonsService.seasons;
  private readonly season = this.seasonsService.activeSeason;
  readonly flightList = this.flightsService.list;
  readonly tournamentList = this.tournamentsService.list;
  /** The lists are shared with other pages: ignore them until this page has asked. */
  private readonly listsRequested = signal(false);

  private readonly user = this.authService.user;
  readonly isAdmin = computed(() => !!this.user()?.is_admin);
  /** Editors can open an event whose sign-ups aren't open, as on the old pages. */
  readonly canEdit = computed(() => {
    const user = this.user();
    return (
      !!user?.is_admin ||
      (this.kind() === 'flight' ? !!user?.edit_flights : !!user?.edit_tournaments)
    );
  });

  readonly listState = computed(() =>
    this.kind() === 'flight' ? this.flightList : this.tournamentList,
  );

  /** This season's events of the chosen kind; `undefined` until loaded. */
  readonly events = computed(() => {
    if (!this.listsRequested()) {
      return undefined;
    }
    if (this.kind() === 'flight') {
      return this.flightList.value()?.map((info) => flightEvent(info, this.now, this.locale));
    }
    const tournaments = this.tournamentList.value();
    return (
      tournaments &&
      [...tournaments].sort(byDate).map((info) => tournamentEvent(info, this.now, this.locale))
    );
  });

  private readonly requested = computed(() => {
    const id = this.requestedId();
    return id === undefined ? undefined : this.events()?.find((event) => event.id === id);
  });

  /** The event whose forms show: in the URL, and open for sign-ups (or this user edits it). */
  readonly selected = computed(() => {
    const event = this.requested();
    return event && (event.status === 'open' || this.canEdit()) ? event : undefined;
  });

  /** Why a linked event isn't showing its form. */
  readonly notice = computed(() => {
    if (this.requestedId() === undefined || !this.events()) {
      return undefined;
    }
    const event = this.requested();
    if (!event) {
      return `That ${this.noun()} isn't in this season's sign-ups. Pick one below.`;
    }
    if (this.selected()) {
      return undefined;
    }
    const day = (date: Date) => formatDate(date, 'MMMM d', this.locale, 'ET');
    return event.status === 'soon'
      ? `Sign-ups for ${event.name} open ${day(event.info.signup_start_date)}.`
      : `Sign-ups for ${event.name} closed ${day(event.info.signup_stop_date)}.`;
  });

  readonly target = computed<SignupTarget | undefined>(
    () => {
      const event = this.selected();
      return event && { kind: event.kind, id: event.id };
    },
    { equal: (a, b) => a?.kind === b?.kind && a?.id === b?.id },
  );

  /** The event whose lists were last requested, so lists left from another page don't show. */
  private readonly loadedFor = signal<string | undefined>(undefined);
  private readonly loaded = computed(() => {
    const target = this.target();
    return !!target && this.loadedFor() === `${target.kind}:${target.id}`;
  });

  readonly teamsState = computed(() =>
    this.kind() === 'flight' ? this.flightsService.teams : this.tournamentsService.teams,
  );
  readonly freeAgentsState = computed(() =>
    this.kind() === 'flight' ? this.flightsService.freeAgents : this.tournamentsService.freeAgents,
  );
  readonly divisionsState = computed(() =>
    this.kind() === 'flight' ? this.flightsService.divisions : this.tournamentsService.divisions,
  );
  readonly substitutesState = this.flightsService.substitutes;

  readonly teams = computed(() =>
    this.loaded() ? (this.teamsState().value() as SignupTeam[] | undefined) : undefined,
  );
  readonly freeAgents = computed(() =>
    this.loaded() ? (this.freeAgentsState().value() as SignupGolfer[] | undefined) : undefined,
  );
  readonly substitutes = computed(() =>
    this.loaded() && this.kind() === 'flight' ? this.substitutesState.value() : undefined,
  );
  readonly divisions = computed(() =>
    this.loaded() ? (this.divisionsState().value() as DivisionData[] | undefined) : undefined,
  );
  readonly teamsError = computed(() => this.loaded() && this.teamsState().error());
  readonly freeAgentsError = computed(() => this.loaded() && this.freeAgentsState().error());
  readonly substitutesError = computed(() => this.loaded() && this.substitutesState.error());
  readonly divisionsError = computed(() => this.loaded() && this.divisionsState().error());

  readonly details = computed(() => {
    const event = this.selected();
    if (!event) {
      return undefined;
    }
    return event.kind === 'flight'
      ? flightDetails(event.info as FlightInfo, this.locale)
      : tournamentDetails(event.info as TournamentInfo, this.locale);
  });

  readonly allGolfers = this.golfersService.allGolfers;
  /** Golfer options for the forms, by name; `undefined` until loaded. */
  readonly golfers = computed(() => {
    const golfers = this.allGolfers.value();
    return golfers && [...golfers].sort((a, b) => a.name.localeCompare(b.name));
  });

  /** How the golfer is joining; back to a team for each event. */
  readonly join = linkedSignal<SignupTarget | undefined, JoinMode>({
    source: this.target,
    computation: () => 'team',
  });
  readonly joinOptions = computed(() => {
    const options: { label: string; value: JoinMode }[] = [
      { label: 'Create a team', value: 'team' },
      { label: 'Free agent', value: 'free-agent' },
    ];
    if (this.kind() === 'flight') {
      options.push({ label: 'Substitute', value: 'substitute' });
    }
    return options;
  });

  /** A team picked from the list, to update; cleared for each event. */
  readonly selectedTeam = linkedSignal<SignupTarget | undefined, SignupTeam | null>({
    source: this.target,
    computation: () => null,
  });

  constructor() {
    this.seasonsService.getSeasons();
    this.golfersService.getAllGolfers();

    effect(() => {
      const season = this.season();
      if (season) {
        untracked(() => {
          this.flightsService.getList(season.year);
          this.tournamentsService.getList(season.year);
          this.listsRequested.set(true);
        });
      }
    });

    effect(() => {
      const target = this.target();
      if (target) {
        untracked(() => this.loadEvent(target));
      }
    });
  }

  private loadEvent(target: SignupTarget): void {
    if (target.kind === 'flight') {
      this.flightsService.getDivisions(target.id);
      this.flightsService.getTeams(target.id);
      this.flightsService.getFreeAgents(target.id);
      this.flightsService.getSubstitutes(target.id);
    } else {
      this.tournamentsService.getDivisions(target.id);
      this.tournamentsService.getTeams(target.id);
      this.tournamentsService.getFreeAgents(target.id);
    }
    this.loadedFor.set(`${target.kind}:${target.id}`);
  }

  /** After a sign-up change: reload the lists, keeping them on screen meanwhile. */
  refresh(): void {
    const target = this.target();
    if (!target) {
      return;
    }
    this.selectedTeam.set(null);
    const keepValue = { keepValue: true };
    if (target.kind === 'flight') {
      this.flightsService.getTeams(target.id, keepValue);
      this.flightsService.getFreeAgents(target.id, keepValue);
      this.flightsService.getSubstitutes(target.id, keepValue);
    } else {
      this.tournamentsService.getTeams(target.id, keepValue);
      this.tournamentsService.getFreeAgents(target.id, keepValue);
    }
  }

  selectKind(kind: SignupKind): void {
    if (kind !== this.kind()) {
      this.router.navigate([], { relativeTo: this.route, queryParams: signupParams(kind) });
    }
  }

  /** The list of this kind, without an event: the phone's back link. */
  readonly listParams = computed(() => signupParams(this.kind()));

  selectTeam(team: SignupTeam): void {
    this.selectedTeam.set(team);
    this.join.set('team');
  }

  registerGolfer(): void {
    this.golferRegistration.open();
  }
}
