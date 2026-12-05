import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { WritableSignal, signal } from '@angular/core';

import { maintenanceGuard } from './maintenance.guard';
import { AuthService } from '../auth/auth.service';
import { User } from '../shared/user.model';
import { environment } from 'src/environments/environment';

describe('maintenanceGuard', () => {
  const originalMaintenance = environment.maintenance;
  let user: WritableSignal<User | null>;

  const makeUser = (isAdmin: boolean) =>
    new User(1, 'u', 'u@a.com', 'U', false, isAdmin, false, false, false, 't', new Date());

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      maintenanceGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;

  const maintenanceUrl = () => TestBed.inject(Router).createUrlTree(['/maintenance']);

  beforeEach(() => {
    user = signal<User | null>(null);
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { user } }],
    });
  });

  afterEach(() => {
    environment.maintenance = originalMaintenance;
  });

  it('allows everyone when maintenance mode is off', async () => {
    environment.maintenance = false;
    expect(runGuard()).toBe(true);
  });

  it('sends logged-out users to the maintenance page during maintenance', async () => {
    environment.maintenance = true;
    expect(runGuard()).toEqual(maintenanceUrl());
  });

  it('sends non-admin users to the maintenance page during maintenance', async () => {
    environment.maintenance = true;
    user.set(makeUser(false));
    expect(runGuard()).toEqual(maintenanceUrl());
  });

  it('lets admins through during maintenance', async () => {
    environment.maintenance = true;
    user.set(makeUser(true));
    expect(runGuard()).toBe(true);
  });
});
