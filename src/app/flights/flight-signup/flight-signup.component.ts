import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TagModule } from 'primeng/tag';

import { FlightsService } from '../flights.service';
import { FlightInfo, FlightTeam } from 'src/app/shared/flight.model';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { Season } from 'src/app/shared/season.model';
import { TeamCreateComponent } from 'src/app/teams/team-create/team-create.component';
import { SubstitutesSignupComponent } from './substitutes-signup/substitutes-signup.component';
import { FlightInfoComponent } from '../flight-home/flight-info/flight-info.component';
import { FlightTeamsComponent } from '../flight-home/flight-teams/flight-teams.component';
import { FlightDivisionsComponent } from '../flight-home/flight-divisions/flight-divisions.component';
import { AuthService } from 'src/app/auth/auth.service';
import { User } from 'src/app/shared/user.model';
import { Golfer } from 'src/app/shared/golfer.model';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { FreeAgentsSignupComponent } from './free-agents-signup/free-agents-signup.component';
import { retryFailed } from 'src/app/shared/request-state';

@Component({
  selector: 'app-flight-signup',
  templateUrl: './flight-signup.component.html',
  styleUrl: './flight-signup.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    NgClass,
    RouterModule,
    ButtonModule,
    CardModule,
    DataViewModule,
    CardListSkeletonComponent,
    SectionErrorComponent,
    TagModule,
    FlightInfoComponent,
    FlightDivisionsComponent,
    FlightTeamsComponent,
    TeamCreateComponent,
    SubstitutesSignupComponent,
    FreeAgentsSignupComponent,
  ],
})
export class FlightSignupComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);

  currentDate = new Date();

  private golfersService = inject(GolfersService);
  readonly allGolfers = this.golfersService.allGolfers;
  /** Golfer options for the sign-up forms, by name; `undefined` until loaded. */
  readonly golfers = computed(() => {
    const golfers = this.allGolfers.value();
    return golfers && [...golfers].sort((a: Golfer, b: Golfer) => a.name.localeCompare(b.name));
  });

  private flightsService = inject(FlightsService);
  /** The season's flights. (Not `list`: the template has a `#list` ref.) */
  readonly flightList = this.flightsService.list;
  readonly flights = computed(() => this.flightList.value() ?? []);
  readonly isLoading = computed(() => !this.flightList.value() && !this.flightList.error());

  selectedFlight: FlightInfo | undefined;
  // The selected flight's sections; each request clears its own, so cards show skeletons.
  readonly flightTeams = this.flightsService.teams;
  readonly flightSubstitutes = this.flightsService.substitutes;
  readonly flightFreeAgents = this.flightsService.freeAgents;
  readonly flightDivisions = this.flightsService.divisions;

  season!: Season;

  private activeSeasonSub: Subscription;
  private seasonsService = inject(SeasonsService);

  isAuthenticated = false;
  currentUser: User | null = null;
  private userSub: Subscription;
  private authService = inject(AuthService);

  selectedTeam: FlightTeam | null = null;

  ngOnInit(): void {
    this.userSub = this.authService.user.subscribe((user) => {
      this.cdr.markForCheck();
      this.isAuthenticated = !user ? false : true;
      if (this.isAuthenticated) {
        this.currentUser = user;
      }
    });

    this.golfersService.getAllGolfers();

    this.activeSeasonSub = this.seasonsService.getActiveSeason().subscribe((result) => {
      this.cdr.markForCheck();
      this.season = result;
      this.flightsService.getList(result.year);
    });

    this.seasonsService.getActiveSeason();
  }

  ngOnDestroy(): void {
    this.userSub.unsubscribe();
    this.activeSeasonSub.unsubscribe();
  }

  getEarliestSignupDate(): Date {
    let d = this.flights()[0].signup_start_date;
    for (const f of this.flights()) {
      if (f.signup_start_date < d) {
        d = f.signup_start_date;
      }
    }
    return d;
  }

  isSignupOpen(info: FlightInfo): boolean {
    return this.currentDate >= info.signup_start_date && this.currentDate <= info.signup_stop_date;
  }

  private getDaysUntilSignupStart(info: FlightInfo): number {
    const timeDiff = info.signup_start_date.getTime() - this.currentDate.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24));
  }

  private getDaysUntilSignupStop(info: FlightInfo): number {
    const timeDiff = info.signup_stop_date.getTime() - this.currentDate.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24));
  }

  getSignupStatusText(flightInfo: FlightInfo) {
    const daysToStart = this.getDaysUntilSignupStart(flightInfo);
    const daysToStop = this.getDaysUntilSignupStop(flightInfo);
    if (daysToStart > 1) {
      return `Opens in ${daysToStart} days`;
    }
    if (daysToStart == 1) {
      return 'Opens tomorrow!';
    }
    if (daysToStop > 2) {
      return `Open`;
    }
    if (daysToStop == 2) {
      return `Closes tomorrow!`;
    }
    if (daysToStop == 1) {
      return `Closes today!`;
    }
    return 'Closed';
  }

  getSignupStatusColor(flightInfo: FlightInfo) {
    const daysToStart = this.getDaysUntilSignupStart(flightInfo);
    const daysToStop = this.getDaysUntilSignupStop(flightInfo);
    if (daysToStart > 0) {
      return 'info';
    }
    if (daysToStop > 2) {
      return 'success';
    }
    if (daysToStop > 0) {
      return 'warn';
    }
    return 'danger';
  }

  selectFlight(info: FlightInfo): void {
    if (!(this.isUserAdmin() || this.canUserEditFlights()) && !this.isSignupOpen(info)) {
      return;
    }
    if (this.selectedFlight?.id !== info.id) {
      this.selectedTeam = null;
    }
    this.selectedFlight = info;
    // Each request clears its card, so it shows a skeleton until this flight's data arrives.
    this.flightsService.getDivisions(info.id);
    this.flightsService.getTeams(info.id);
    this.flightsService.getSubstitutes(info.id);
    this.flightsService.getFreeAgents(info.id);
  }

  /** Retries the free agent and substitute lists, whichever failed. */
  retrySignupLists(): void {
    retryFailed(this.flightFreeAgents, this.flightSubstitutes);
  }

  handleTeamSelectionChange(team: FlightTeam | null): void {
    this.selectedTeam = team;
  }

  /** After a sign-up change: reload the lists it affects, keeping them on screen meanwhile. */
  refreshSelectedFlightTeams(flightId: number): void {
    this.flightsService.getTeams(flightId, { keepValue: true });
    this.flightsService.getSubstitutes(flightId, { keepValue: true });
    this.flightsService.getFreeAgents(flightId, { keepValue: true });
  }

  isUserAdmin(): boolean {
    if (!this.currentUser) {
      return false;
    }
    if (!this.currentUser.is_admin) {
      return false;
    }
    return this.currentUser.is_admin;
  }

  canUserEditFlights(): boolean {
    if (!this.currentUser) {
      return false;
    }
    if (!this.currentUser.edit_flights) {
      return false;
    }
    return this.currentUser.edit_flights;
  }
}
