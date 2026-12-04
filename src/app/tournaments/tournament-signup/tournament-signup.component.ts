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
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';

import { TournamentsService } from '../tournaments.service';
import { TournamentInfo, TournamentTeam } from 'src/app/shared/tournament.model';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { Season } from 'src/app/shared/season.model';
import { Golfer } from 'src/app/shared/golfer.model';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { User } from 'src/app/shared/user.model';
import { AuthService } from 'src/app/auth/auth.service';
import { TournamentInfoComponent } from '../tournament-home/tournament-info/tournament-info.component';
import { TournamentTeamsComponent } from '../tournament-home/tournament-teams/tournament-teams.component';
import { TournamentDivisionsComponent } from '../tournament-home/tournament-divisions/tournament-divisions.component';
import { TournamentTeamCreateComponent } from 'src/app/teams/tournament-team-create/tournament-team-create.component';
import { FreeAgentsSignupComponent } from 'src/app/flights/flight-signup/free-agents-signup/free-agents-signup.component';

@Component({
  selector: 'app-tournament-signup',
  templateUrl: './tournament-signup.component.html',
  styleUrl: './tournament-signup.component.css',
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
    TournamentInfoComponent,
    TournamentTeamsComponent,
    TournamentDivisionsComponent,
    TournamentTeamCreateComponent,
    FreeAgentsSignupComponent,
  ],
})
export class TournamentSignupComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);

  currentDate = new Date();

  private golfersService = inject(GolfersService);
  readonly allGolfers = this.golfersService.allGolfers;
  /** Golfer options for the sign-up forms, by name; `undefined` until loaded. */
  readonly golfers = computed(() => {
    const golfers = this.allGolfers.value();
    return golfers && [...golfers].sort((a: Golfer, b: Golfer) => a.name.localeCompare(b.name));
  });

  private tournamentsService = inject(TournamentsService);
  /** The season's tournaments. (Not `list`: the template has a `#list` ref.) */
  readonly tournamentInfoList = this.tournamentsService.list;
  readonly tournaments = computed(() => this.tournamentInfoList.value() ?? []);
  readonly isLoading = computed(
    () => !this.tournamentInfoList.value() && !this.tournamentInfoList.error(),
  );

  selectedTournament: TournamentInfo | undefined;
  // The selected tournament's sections; each request clears its own, so cards show skeletons.
  readonly tournamentTeams = this.tournamentsService.teams;
  readonly tournamentFreeAgents = this.tournamentsService.freeAgents;
  readonly tournamentDivisions = this.tournamentsService.divisions;

  season!: Season;

  private activeSeasonSub: Subscription;
  private seasonsService = inject(SeasonsService);

  isAuthenticated = false;
  currentUser: User | null = null;
  private userSub: Subscription;
  private authService = inject(AuthService);

  selectedTeam: TournamentTeam | null = null;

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
      this.tournamentsService.getList(result.year);
    });

    this.seasonsService.getActiveSeason();
  }

  ngOnDestroy(): void {
    this.userSub.unsubscribe();
    this.activeSeasonSub.unsubscribe();
  }

  getEarliestSignupDate(): Date {
    let d = this.tournaments()[0].signup_start_date;
    for (const f of this.tournaments()) {
      if (f.signup_start_date < d) {
        d = f.signup_start_date;
      }
    }
    return d;
  }

  isSignupOpen(info: TournamentInfo): boolean {
    return this.currentDate >= info.signup_start_date && this.currentDate <= info.signup_stop_date;
  }

  private getDaysUntilSignupStart(info: TournamentInfo): number {
    const timeDiff = info.signup_start_date.getTime() - this.currentDate.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24));
  }

  private getDaysUntilSignupStop(info: TournamentInfo): number {
    const timeDiff = info.signup_stop_date.getTime() - this.currentDate.getTime();
    return Math.ceil(timeDiff / (1000 * 3600 * 24));
  }

  getSignupStatusText(flightInfo: TournamentInfo) {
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

  getSignupStatusColor(flightInfo: TournamentInfo) {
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

  selectTournament(info: TournamentInfo): void {
    if (!(this.isUserAdmin() || this.canUserEditTournaments()) && !this.isSignupOpen(info)) {
      return;
    }
    if (this.selectedTournament?.id !== info.id) {
      this.selectedTeam = null;
    }
    this.selectedTournament = info;
    // Each request clears its card, so it shows a skeleton until this tournament's data arrives.
    this.tournamentsService.getDivisions(info.id);
    this.tournamentsService.getTeams(info.id);
    this.tournamentsService.getFreeAgents(info.id);
  }

  handleTeamSelectionChange(team: TournamentTeam | null): void {
    this.selectedTeam = team;
  }

  /** After a sign-up change: reload teams and free agents, keeping them on screen meanwhile. */
  refreshSelectedTournamentTeams(tournamentId: number): void {
    this.tournamentsService.getTeams(tournamentId, { keepValue: true });
    this.tournamentsService.getFreeAgents(tournamentId, { keepValue: true });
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

  canUserEditTournaments(): boolean {
    if (!this.currentUser) {
      return false;
    }
    if (!this.currentUser.edit_tournaments) {
      return false;
    }
    return this.currentUser.edit_tournaments;
  }
}
