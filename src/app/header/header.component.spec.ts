import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WritableSignal, signal } from '@angular/core';
import { Route, Router, provideRouter } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';

import { HeaderComponent } from './header.component';
import { APIService } from '../api/api.service';
import { AuthService } from '../auth/auth.service';
import { LeagueDuesPaymentComponent } from '../payments/league-dues-payment/league-dues-payment.component';
import { TournamentEntryFeePaymentComponent } from '../payments/tournament-entry-fee-payment/tournament-entry-fee-payment.component';
import { User } from '../shared/user.model';
import { ThemeService } from '../theme/theme.service';
import { routes } from '../app.routes';

/** Every full path the app routes, e.g. `flight/edit/:id`, with its children joined on. */
function routePaths(config: Route[], prefix = ''): string[] {
  return config.flatMap((route) => {
    if (route.path === undefined || route.path === '**') return [];
    const path = [prefix, route.path].filter(Boolean).join('/');
    return [path, ...routePaths(route.children ?? [], path)];
  });
}

/** Whether `url` (no query) matches one of the paths, `:param` matching any one segment. */
function isRouted(url: string, paths: string[]): boolean {
  const segments = url.replace(/^\//, '').split('?')[0].split('/').filter(Boolean);
  return paths.some((path) => {
    const parts = path.split('/').filter(Boolean);
    return (
      parts.length === segments.length &&
      parts.every((part, i) => part.startsWith(':') || part === segments[i])
    );
  });
}

const labels = (items: MenuItem[]) => items.map((item) => item.label);

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;
  let header: HeaderComponent;
  let user: WritableSignal<User | null>;
  let logout: ReturnType<typeof vi.fn>;
  let dialogService: { open: ReturnType<typeof vi.fn> };
  let getInfo: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    dialogService = { open: vi.fn() };
    getInfo = vi.fn();
    user = signal<User | null>(null);
    logout = vi.fn(() => user.set(null));
    TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, logout } },
        { provide: APIService, useValue: { info: signal({ version: '1.2.3' }), getInfo } },
        { provide: ThemeService, useValue: { isDark: () => false, toggleTheme: vi.fn() } },
      ],
    });
    TestBed.overrideComponent(HeaderComponent, {
      set: { providers: [{ provide: DialogService, useValue: dialogService }] },
    });
    fixture = TestBed.createComponent(HeaderComponent);
    header = fixture.componentInstance;
    fixture.detectChanges();
  });

  const text = () => (fixture.nativeElement as HTMLElement).textContent;
  const buttons = () =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).map((b) =>
      b.textContent?.trim(),
    );
  const login = (fields: Partial<User>) => {
    user.set(fields as User);
    fixture.detectChanges();
  };

  it('shows the league menus and Login, and no Admin menu, when logged out', () => {
    expect(text()).toContain('Golfers');
    expect(text()).toContain('Sign-ups');
    expect(buttons()).toEqual(expect.arrayContaining(['Payments', 'Scorecards', 'Help']));
    expect(buttons()).not.toContain('Admin');
    expect(text()).toContain('Login');
    expect(header.adminGroups()).toEqual([]);
    expect(labels(header.scorecardItems())).toEqual(['Print a match scorecard']);
  });

  it('shows each Admin item only to the users who may open it', () => {
    login({ edit_payments: true });
    expect(buttons()).toContain('Admin');
    expect(header.adminGroups().map((g) => [g.label, labels(g.items)])).toEqual([
      ['Payments', ['League dues', 'Tournament entry fees']],
    ]);

    login({ edit_flights: true });
    expect(header.adminGroups().map((g) => [g.label, labels(g.items)])).toEqual([
      ['Create', ['New flight']],
    ]);
    expect(labels(header.scorecardItems())).toEqual([
      'Print a match scorecard',
      'Post flight scores',
    ]);

    login({ is_admin: true });
    expect(header.adminGroups().map((g) => [g.label, labels(g.items)])).toEqual([
      ['Season', ['Season setup', 'Qualifying scores', 'Manage users']],
      ['Create', ['New flight', 'New tournament']],
      ['Payments', ['League dues', 'Tournament entry fees']],
    ]);
  });

  it('shows Logout when logged in, and Login again after logging out', () => {
    login({ is_admin: false });
    expect(text()).toContain('Logout');
    (
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Logout',
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(logout).toHaveBeenCalled();
    expect(text()).toContain('Login');
  });

  it('puts everything in the phone drawer, grouped', () => {
    login({ is_admin: true });
    expect(header.drawerGroups().map((g) => [g.label, labels(g.items)])).toEqual([
      ['', ['Home', 'Golfers', 'Sign-ups']],
      ['Payments', ['Pay league dues', 'Pay tournament entry fees']],
      ['Scorecards', ['Print a match scorecard', 'Post flight scores', 'Post tournament scores']],
      [
        'Admin',
        [
          'Season setup',
          'Qualifying scores',
          'Manage users',
          'New flight',
          'New tournament',
          'League dues',
          'Tournament entry fees',
        ],
      ],
      ['Help', ['Rules and bylaws', 'Contact the webmaster', 'Legacy website']],
    ]);
  });

  it('links only to pages that exist (#418)', () => {
    login({ is_admin: true, edit_flights: true, edit_tournaments: true, edit_payments: true });
    const links = header
      .drawerGroups()
      .flatMap((group) => group.items)
      .flatMap((item) => (item.routerLink ? [item.routerLink as string] : []));
    expect(links.length).toBeGreaterThan(10);
    const paths = routePaths(routes);
    expect(links.filter((url) => !isRouted(url, paths))).toEqual([]);
  });

  it('loads and opens the payment dialogs from the Payments menu', async () => {
    await header.paymentItems[0].command!({});
    expect(dialogService.open).toHaveBeenLastCalledWith(
      LeagueDuesPaymentComponent,
      expect.objectContaining({ header: 'Pay league dues', breakpoints: { '640px': '100vw' } }),
    );

    await header.paymentItems[1].command!({});
    expect(dialogService.open).toHaveBeenLastCalledWith(
      TournamentEntryFeePaymentComponent,
      expect.objectContaining({ header: 'Pay tournament entry fees' }),
    );
  });

  it('opens the rules dialog over the current page from Help', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    header.helpItems()[0].command!({});
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { rules: 'overview' },
      queryParamsHandling: 'merge',
    });
  });

  it('shows the website and API versions in Help, in place of the footer', () => {
    expect(getInfo).toHaveBeenCalled();
    expect(header.helpItems().find((i) => i.label === 'Contact the webmaster')?.url).toMatch(
      /^mailto:/,
    );
    // The drawer's Help group shows the versions without opening a popup
    expect(text()).not.toContain('API 1.2.3'); // the drawer isn't open
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!
      .click();
    fixture.detectChanges();
    expect(document.body.textContent).toContain('API 1.2.3');
  });
});
