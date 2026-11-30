import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { MenuItem } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';

import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notifications/notification.service';
import { FlightsService } from '../flights/flights.service';
import { FlightInfo } from '../shared/flight.model';
import { User } from '../shared/user.model';
import { TournamentsService } from '../tournaments/tournaments.service';
import { TournamentInfo } from '../shared/tournament.model';
import { environment } from 'src/environments/environment';
import { SeasonsService } from '../seasons/seasons.service';
import { Season } from '../shared/season.model';
import { TeamCreateComponent } from '../teams/team-create/team-create.component';
import { ThemeService } from '../theme/theme.service';
import { LeagueDuesPaymentComponent } from '../payments/league-dues-payment/league-dues-payment.component';
import { TournamentEntryFeePaymentComponent } from '../payments/tournament-entry-fee-payment/tournament-entry-fee-payment.component';
import { Bind } from 'primeng/bind';
import { Menubar } from 'primeng/menubar';
import { Image } from 'primeng/image';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css'],
  providers: [TeamCreateComponent, DialogService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Bind, Menubar, Image, RouterLink, Button],
})
export class HeaderComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  title = environment.title;
  maintenance = environment.maintenance;

  isAuthenticated = false;
  private userSub: Subscription;
  currentUser: User | null = null;

  activeSeason: Season;
  private activeSeasonSub: Subscription;

  flights: FlightInfo[] = [];
  private flightsSub: Subscription;

  tournaments: TournamentInfo[] = [];
  private tournamentsSub: Subscription;

  items: MenuItem[] | undefined;

  public themeService = inject(ThemeService);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private flightsService = inject(FlightsService);
  private seasonsService = inject(SeasonsService);
  private tournamentsService = inject(TournamentsService);
  private teamCreateComponent = inject(TeamCreateComponent);
  private dialogService = inject(DialogService);

  ngOnInit(): void {
    this.updateMenuItems();

    this.userSub = this.authService.user.subscribe((user) => {
      this.cdr.markForCheck();
      this.isAuthenticated = !user ? false : true;
      this.currentUser = user;
      this.updateMenuItems();
    });

    this.flightsSub = this.flightsService.getListUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.flights = result;
    });

    this.tournamentsSub = this.tournamentsService.getListUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.tournaments = result;
    });

    this.activeSeasonSub = this.seasonsService.getActiveSeason().subscribe((result) => {
      this.cdr.markForCheck();
      console.log(`[HeaderComponent] Received active season: year=${result.year}`);
      this.activeSeason = result;
      this.flightsService.getList(this.activeSeason.year);
      this.tournamentsService.getList(this.activeSeason.year);
    });
  }

  ngOnDestroy(): void {
    this.userSub.unsubscribe();
    this.flightsSub.unsubscribe();
    this.activeSeasonSub.unsubscribe();
    this.tournamentsSub.unsubscribe();
  }

  updateMenuItems(): void {
    this.items = [
      {
        label: 'Search',
        icon: 'pi pi-search',
        visible: this.currentUser?.is_admin || !this.maintenance,
        items: [
          {
            label: 'Golfers',
            icon: 'pi pi-users',
            visible: true,
            route: '/golfer-search',
          },
          {
            label: 'Courses',
            icon: 'pi pi-home',
            visible: this.currentUser?.is_admin,
            route: '/courses',
          },
        ],
      },
      {
        label: 'Sign-Ups',
        icon: 'pi pi-clipboard',
        visible: this.currentUser?.is_admin || !this.maintenance,
        items: [
          {
            label: 'Register Golfer',
            icon: 'pi pi-user-plus',
            visible: true,
            callback: () => this.teamCreateComponent.onRegisterGolfer(),
          },
          {
            label: 'Flights',
            icon: 'pi pi-venus',
            visible: true,
            route: '/flight-signup',
          },
          {
            label: 'Tournaments',
            icon: 'pi pi-trophy',
            visible: true,
            route: '/tournament-signup',
          },
        ],
      },
      {
        label: 'Payments',
        icon: 'pi pi-dollar',
        visible: this.currentUser?.is_admin || !this.maintenance,
        items: [
          {
            label: 'League Dues',
            icon: 'pi pi-venus',
            visible: true,
            callback: () => this.onPayDues(),
          },
          {
            label: 'Tournament Entry Fees',
            icon: 'pi pi-trophy',
            visible: true,
            callback: () => this.onPayEntryFees(),
          },
        ],
      },
      {
        label: 'Scorecards',
        icon: 'pi pi-pen-to-square',
        visible: this.currentUser?.is_admin || !this.maintenance,
        items: [
          {
            label: 'Flight Match',
            icon: 'pi pi-venus',
            visible: true,
            route: '/flight-scorecard',
          },
          {
            label: 'Submit Scorecard',
            icon: 'pi pi-pen-to-square',
            visible: this.currentUser?.is_admin,
            route: '/match-scorecard',
          },
          {
            label: 'Post Flight Scores',
            icon: 'pi pi-pen-to-square',
            visible: this.currentUser?.is_admin || this.currentUser?.edit_flights,
            route: '/flight-scorecard/edit',
          },
          {
            label: 'Post Tournament Scores',
            icon: 'pi pi-pen-to-square',
            visible: this.currentUser?.is_admin || this.currentUser?.edit_tournaments,
            route: '/tournament/scores',
          },
        ],
      },
      {
        label: 'Legacy Website',
        icon: 'pi pi-history',
        visible: this.currentUser?.is_admin || !this.maintenance,
        url: 'http://aplgolfleague.com/cgi-bin/golf_cgi/aplgolf.pl',
      },
      {
        label: 'Admin',
        icon: 'pi pi-cog',
        visible:
          this.currentUser?.is_admin ||
          this.currentUser?.edit_flights ||
          this.currentUser?.edit_tournaments ||
          this.currentUser?.edit_payments,
        items: [
          {
            label: 'Season Setup',
            icon: 'pi pi-calendar',
            visible: this.currentUser?.is_admin,
            route: '/season/setup',
          },
          {
            label: 'Qualifying Scores',
            icon: 'pi pi-venus',
            visible: this.currentUser?.is_admin,
            route: '/golfer/qualifying',
          },
          {
            label: 'Add Course',
            icon: 'pi pi-plus',
            visible: this.currentUser?.is_admin,
            route: '/courses/edit',
          },
          {
            label: 'Treasury',
            icon: 'pi pi-dollar',
            visible: this.currentUser?.is_admin || this.currentUser?.edit_payments,
            items: [
              {
                label: 'League Dues',
                icon: 'pi pi-venus',
                visible: this.currentUser?.is_admin || this.currentUser?.edit_payments,
                route: '/dues-payments',
              },
              {
                label: 'Tournaments',
                icon: 'pi pi-trophy',
                visible: this.currentUser?.is_admin || this.currentUser?.edit_payments,
                route: '/fee-payments',
              },
            ],
          },
          {
            label: 'Manage Users',
            icon: 'pi pi-users',
            visible: this.currentUser?.is_admin,
            route: '/auth/manage',
          },
        ],
      },
    ];
  }

  onLogout(): void {
    this.authService.logout();
    this.currentUser = null;
    this.updateMenuItems();
  }

  onPayDues(): void {
    this.dialogService.open(LeagueDuesPaymentComponent, {
      header: 'Pay League Dues',
      width: 'auto',
      modal: true,
      breakpoints: {
        '960px': '75vw',
        '640px': '90vw',
      },
    });
  }

  onPayEntryFees(): void {
    this.dialogService.open(TournamentEntryFeePaymentComponent, {
      header: 'Pay Tournament Entry Fees',
      width: 'auto',
      modal: true,
      breakpoints: {
        '960px': '75vw',
        '640px': '90vw',
      },
    });
  }
}
