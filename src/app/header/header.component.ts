import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';

import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notifications/notification.service';
import { User } from '../shared/user.model';
import { environment } from 'src/environments/environment';
import { GolferRegistrationService } from '../golfers/golfer-registration.service';
import { ThemeService } from '../theme/theme.service';
import { Bind } from 'primeng/bind';
import { Menubar } from 'primeng/menubar';
import { Image } from 'primeng/image';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
  providers: [DialogService, GolferRegistrationService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'print:hidden' },
  imports: [Bind, Menubar, Image, RouterLink, Button],
})
export class HeaderComponent {
  title = environment.title;
  maintenance = environment.maintenance;

  public themeService = inject(ThemeService);
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private golferRegistration = inject(GolferRegistrationService);
  private dialogService = inject(DialogService);

  readonly isAuthenticated = computed(() => !!this.authService.user());
  /** The menu, rebuilt whenever the user logs in or out. */
  readonly items = computed(() => this.buildMenuItems(this.authService.user()));

  private buildMenuItems(user: User | null): MenuItem[] {
    return [
      {
        label: 'Search',
        icon: 'pi pi-search',
        visible: user?.is_admin || !this.maintenance,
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
            visible: user?.is_admin,
            route: '/courses',
          },
        ],
      },
      {
        label: 'Sign-Ups',
        icon: 'pi pi-clipboard',
        visible: user?.is_admin || !this.maintenance,
        items: [
          {
            label: 'Register Golfer',
            icon: 'pi pi-user-plus',
            visible: true,
            callback: () => this.golferRegistration.open(),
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
        visible: user?.is_admin || !this.maintenance,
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
        visible: user?.is_admin || !this.maintenance,
        items: [
          {
            label: 'Flight Match',
            icon: 'pi pi-venus',
            visible: true,
            route: '/flight-scorecard',
          },
          {
            label: 'Post Flight Scores',
            icon: 'pi pi-pen-to-square',
            visible: user?.is_admin || user?.edit_flights,
            route: '/flight-scorecard/edit',
          },
          {
            label: 'Post Tournament Scores',
            icon: 'pi pi-pen-to-square',
            visible: user?.is_admin || user?.edit_tournaments,
            route: '/tournament/scores',
          },
        ],
      },
      {
        label: 'Legacy Website',
        icon: 'pi pi-history',
        visible: user?.is_admin || !this.maintenance,
        url: 'http://aplgolfleague.com/cgi-bin/golf_cgi/aplgolf.pl',
      },
      {
        label: 'Admin',
        icon: 'pi pi-cog',
        visible:
          user?.is_admin || user?.edit_flights || user?.edit_tournaments || user?.edit_payments,
        items: [
          {
            label: 'Season Setup',
            icon: 'pi pi-calendar',
            visible: user?.is_admin,
            route: '/season/setup',
          },
          {
            label: 'Qualifying Scores',
            icon: 'pi pi-venus',
            visible: user?.is_admin,
            route: '/golfer/qualifying',
          },
          {
            label: 'Add Course',
            icon: 'pi pi-plus',
            visible: user?.is_admin,
            route: '/courses/edit',
          },
          {
            label: 'Treasury',
            icon: 'pi pi-dollar',
            visible: user?.is_admin || user?.edit_payments,
            items: [
              {
                label: 'League Dues',
                icon: 'pi pi-venus',
                visible: user?.is_admin || user?.edit_payments,
                route: '/dues-payments',
              },
              {
                label: 'Tournaments',
                icon: 'pi pi-trophy',
                visible: user?.is_admin || user?.edit_payments,
                route: '/fee-payments',
              },
            ],
          },
          {
            label: 'Manage Users',
            icon: 'pi pi-users',
            visible: user?.is_admin,
            route: '/auth/manage',
          },
        ],
      },
    ];
  }

  onLogout(): void {
    this.authService.logout();
  }

  // The payment dialogs (and PayPal's buttons) load on first use, not with every page.
  async onPayDues(): Promise<void> {
    const { LeagueDuesPaymentComponent } =
      await import('../payments/league-dues-payment/league-dues-payment.component');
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

  async onPayEntryFees(): Promise<void> {
    const { TournamentEntryFeePaymentComponent } =
      await import('../payments/tournament-entry-fee-payment/tournament-entry-fee-payment.component');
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
