import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WritableSignal, signal } from '@angular/core';
import { Route, provideRouter } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';

import { HeaderComponent } from './header.component';
import { AuthService } from '../auth/auth.service';
import { GolferRegistrationService } from '../golfers/golfer-registration.service';
import { LeagueDuesPaymentComponent } from '../payments/league-dues-payment/league-dues-payment.component';
import { TournamentEntryFeePaymentComponent } from '../payments/tournament-entry-fee-payment/tournament-entry-fee-payment.component';
import { User } from '../shared/user.model';
import { ThemeService } from '../theme/theme.service';
import { NotificationService } from '../notifications/notification.service';
import { mockNotificationService } from '../testing/component-testing';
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

describe('HeaderComponent', () => {
  afterEach(() => vi.unstubAllGlobals());
  let fixture: ComponentFixture<HeaderComponent>;
  let user: WritableSignal<User | null>;
  let logout: ReturnType<typeof vi.fn>;
  let dialogService: { open: ReturnType<typeof vi.fn> };
  let golferRegistration: { open: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    dialogService = { open: vi.fn() };
    golferRegistration = { open: vi.fn() };
    // PrimeNG's menubar listens for its mobile breakpoint; jsdom has no matchMedia.
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    );
    user = signal<User | null>(null);
    logout = vi.fn(() => user.set(null));
    TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, logout } },
        { provide: NotificationService, useValue: mockNotificationService() },
        { provide: ThemeService, useValue: { isDark: () => false, toggleTheme: vi.fn() } },
      ],
    });
    TestBed.overrideComponent(HeaderComponent, {
      set: {
        providers: [
          { provide: DialogService, useValue: dialogService },
          { provide: GolferRegistrationService, useValue: golferRegistration },
        ],
      },
    });
    fixture = TestBed.createComponent(HeaderComponent);
    fixture.detectChanges();
  });

  const menu = (label: string): MenuItem | undefined =>
    fixture.componentInstance.items().find((item) => item.label === label);
  const text = () => (fixture.nativeElement as HTMLElement).textContent;

  it('shows Login and hides the Admin menu when logged out', () => {
    expect(text()).toContain('Login');
    expect(text()).not.toContain('Logout');
    expect(menu('Admin')?.visible).toBeFalsy();
  });

  it('updates the menu when a user logs in and out', () => {
    user.set({ is_admin: false, edit_payments: true } as User);
    fixture.detectChanges();
    expect(text()).toContain('Logout');
    const admin = menu('Admin');
    expect(admin?.visible).toBe(true);
    // A treasurer sees Treasury but not the admin-only pages.
    expect(admin?.items?.find((i) => i.label === 'Treasury')?.visible).toBe(true);
    expect(admin?.items?.find((i) => i.label === 'Season Setup')?.visible).toBeFalsy();

    (
      Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Logout'),
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(logout).toHaveBeenCalled();
    expect(text()).toContain('Login');
    expect(menu('Admin')?.visible).toBeFalsy();
  });

  const subItem = (menuLabel: string, label: string): MenuItem =>
    menu(menuLabel)!.items!.find((i) => i.label === label)!;

  it('links only to pages that exist (#418)', () => {
    user.set({
      is_admin: true,
      edit_flights: true,
      edit_tournaments: true,
      edit_payments: true,
    } as User);
    fixture.detectChanges();
    const links = (items: MenuItem[] = []): string[] =>
      items.flatMap((item) => [
        ...(item['route'] ? [item['route'] as string] : []),
        ...links(item.items),
      ]);
    const all = links(fixture.componentInstance.items());
    expect(all.length).toBeGreaterThan(5);
    const paths = routePaths(routes);
    expect(all.filter((url) => !isRouted(url, paths))).toEqual([]);
  });

  it('opens Register Golfer from the Sign-Ups menu', () => {
    subItem('Sign-Ups', 'Register Golfer')['callback']();
    expect(golferRegistration.open).toHaveBeenCalled();
  });

  it('loads and opens the payment dialogs from the Payments menu', async () => {
    await subItem('Payments', 'League Dues')['callback']();
    expect(dialogService.open).toHaveBeenLastCalledWith(
      LeagueDuesPaymentComponent,
      expect.objectContaining({ header: 'Pay league dues', breakpoints: { '640px': '100vw' } }),
    );

    await subItem('Payments', 'Tournament Entry Fees')['callback']();
    expect(dialogService.open).toHaveBeenLastCalledWith(
      TournamentEntryFeePaymentComponent,
      expect.objectContaining({ header: 'Pay tournament entry fees' }),
    );
  });
});
