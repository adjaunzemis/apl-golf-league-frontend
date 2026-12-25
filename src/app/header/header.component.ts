import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { Button, ButtonDirective } from 'primeng/button';
import { Drawer } from 'primeng/drawer';
import { DialogService } from 'primeng/dynamicdialog';
import { Menu } from 'primeng/menu';

import { APIService } from '../api/api.service';
import { AuthService } from '../auth/auth.service';
import { formDialogConfig } from '../shared/form-dialog/form-dialog';
import { ThemeService } from '../theme/theme.service';
import { environment } from 'src/environments/environment';

/** A heading and its links, in the Admin menu and the phone drawer. */
export interface MenuGroup {
  label: string;
  items: MenuItem[];
}

const LEGACY_WEBSITE = 'http://aplgolfleague.com/cgi-bin/golf_cgi/aplgolf.pl';
const WEBMASTER_EMAIL = 'adjaunzemis@gmail.com';

/** The menu bar (#406): Golfers, Sign-ups, Payments, Scorecards and Admin, with Help on the right. */
@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
  providers: [DialogService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block print:hidden' },
  imports: [RouterLink, Button, ButtonDirective, Drawer, Menu],
})
export class HeaderComponent {
  protected readonly themeService = inject(ThemeService);
  private readonly authService = inject(AuthService);
  private readonly dialogService = inject(DialogService);
  private readonly router = inject(Router);
  private readonly apiService = inject(APIService);

  protected readonly websiteVersion = environment.version;
  protected readonly apiVersion = computed(() => this.apiService.info()?.version ?? '--');

  readonly isAuthenticated = computed(() => !!this.authService.user());
  /** In maintenance mode only admins see the league's pages. */
  readonly showLeagueMenus = computed(
    () => !!this.authService.user()?.is_admin || !environment.maintenance,
  );

  /** The phone menu, a drawer. */
  protected readonly drawerOpen = signal(false);
  /** The desktop popup menu that's open, for `aria-expanded`. */
  protected readonly openMenu = signal<string | null>(null);

  readonly paymentItems: MenuItem[] = [
    { label: 'Pay league dues', command: () => this.onPayDues() },
    { label: 'Pay tournament entry fees', command: () => this.onPayEntryFees() },
  ];

  readonly scorecardItems = computed<MenuItem[]>(() => {
    const user = this.authService.user();
    return shown([
      { label: 'Print a match scorecard', routerLink: '/flight-scorecard' },
      {
        label: 'Post flight scores',
        routerLink: '/flight-scorecard/edit',
        visible: !!(user?.is_admin || user?.edit_flights),
      },
      {
        label: 'Post tournament scores',
        routerLink: '/tournament/scores',
        visible: !!(user?.is_admin || user?.edit_tournaments),
      },
    ]);
  });

  /** Admin pages, grouped; a group with nothing the user may open is left out. */
  readonly adminGroups = computed<MenuGroup[]>(() => {
    const user = this.authService.user();
    const admin = !!user?.is_admin;
    const groups: MenuGroup[] = [
      {
        label: 'Season',
        items: [
          { label: 'Season setup', routerLink: '/season/setup', visible: admin },
          { label: 'Qualifying scores', routerLink: '/golfer/qualifying', visible: admin },
          { label: 'Manage users', routerLink: '/auth/manage', visible: admin },
        ],
      },
      {
        label: 'Create',
        items: [
          {
            label: 'New flight',
            routerLink: '/flight/create',
            visible: admin || !!user?.edit_flights,
          },
          {
            label: 'New tournament',
            routerLink: '/tournament/create',
            visible: admin || !!user?.edit_tournaments,
          },
        ],
      },
      {
        label: 'Payments',
        items: [
          {
            label: 'League dues',
            routerLink: '/payment-records',
            queryParams: { type: 'dues' },
            visible: admin || !!user?.edit_payments,
          },
          {
            label: 'Tournament entry fees',
            routerLink: '/payment-records',
            queryParams: { type: 'fees' },
            visible: admin || !!user?.edit_payments,
          },
        ],
      },
    ];
    return groups
      .map((group) => ({ ...group, items: shown(group.items) }))
      .filter((group) => group.items.length > 0);
  });

  /** The Admin popup: one heading per group (p-menu shows an item with `items` as a heading). */
  readonly adminItems = computed<MenuItem[]>(() =>
    this.adminGroups().map((group) => ({ label: group.label, items: group.items })),
  );

  readonly helpItems = computed<MenuItem[]>(() =>
    shown([
      {
        label: 'Rules and bylaws',
        command: () => this.openRules(),
        visible: this.showLeagueMenus(),
      },
      { label: 'Contact the webmaster', url: `mailto:${WEBMASTER_EMAIL}` },
      { label: 'Legacy website', url: LEGACY_WEBSITE, visible: this.showLeagueMenus() },
    ]),
  );

  /** Everything, for the phone drawer. */
  readonly drawerGroups = computed<MenuGroup[]>(() => [
    ...(this.showLeagueMenus()
      ? [
          {
            label: '',
            items: [
              { label: 'Home', routerLink: '/' },
              { label: 'Golfers', routerLink: '/golfer-search' },
              { label: 'Sign-ups', routerLink: '/signups' },
            ],
          },
          { label: 'Payments', items: this.paymentItems },
          { label: 'Scorecards', items: this.scorecardItems() },
        ]
      : []),
    ...(this.adminGroups().length > 0
      ? [{ label: 'Admin', items: this.adminGroups().flatMap((group) => group.items) }]
      : []),
    { label: 'Help', items: this.helpItems() },
  ]);

  constructor() {
    this.apiService.getInfo();
  }

  onLogout(): void {
    this.authService.logout();
  }

  /** Runs a drawer item, then closes the drawer. */
  protected select(item: MenuItem): void {
    this.drawerOpen.set(false);
    item.command?.({ item });
  }

  /** The rules dialog opens over the current page while the URL has `?rules=`. */
  openRules(): void {
    void this.router.navigate([], {
      queryParams: { rules: 'overview' },
      queryParamsHandling: 'merge',
    });
  }

  // The payment dialogs (and PayPal's buttons) load on first use, not with every page.
  async onPayDues(): Promise<void> {
    const { LeagueDuesPaymentComponent } =
      await import('../payments/league-dues-payment/league-dues-payment.component');
    this.dialogService.open(LeagueDuesPaymentComponent, formDialogConfig('Pay league dues'));
  }

  async onPayEntryFees(): Promise<void> {
    const { TournamentEntryFeePaymentComponent } =
      await import('../payments/tournament-entry-fee-payment/tournament-entry-fee-payment.component');
    this.dialogService.open(
      TournamentEntryFeePaymentComponent,
      formDialogConfig('Pay tournament entry fees'),
    );
  }
}

/** The items the user may see. */
function shown(items: MenuItem[]): MenuItem[] {
  return items.filter((item) => item.visible !== false);
}
