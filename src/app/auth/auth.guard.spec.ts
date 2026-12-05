import type { MockedObject } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { WritableSignal, signal } from '@angular/core';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { User } from '../shared/user.model';

describe('authGuard', () => {
  let authServiceMock: {
    user: WritableSignal<User | null>;
  };
  let routerMock: Pick<MockedObject<Router>, 'createUrlTree'>;

  const runGuard = (route: ActivatedRouteSnapshot) =>
    TestBed.runInInjectionContext(() => authGuard(route, {} as RouterStateSnapshot)) as
      boolean | UrlTree;

  const futureDate = new Date(Date.now() + 3600 * 1000);
  const standardUser = new User(
    1,
    'golfer1',
    'g@a.com',
    'Standard User',
    false,
    false,
    false,
    false,
    false,
    'token-123',
    futureDate,
  );
  const adminUser = new User(
    2,
    'admin1',
    'a@a.com',
    'Admin User',
    false,
    true,
    true,
    true,
    true,
    'token-admin',
    futureDate,
  );

  beforeEach(() => {
    authServiceMock = {
      user: signal<User | null>(null),
    };
    routerMock = {
      createUrlTree: vi.fn().mockName('Router.createUrlTree'),
    };
    routerMock.createUrlTree.mockImplementation(
      (commands: readonly unknown[]) => ({ url: commands.join('/') }) as unknown as UrlTree,
    );

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: Router, useValue: routerMock },
      ],
    });
  });

  it('should redirect unauthenticated users to /auth/login', async () => {
    authServiceMock.user.set(null);
    const dummyRoute = { data: {} } as ActivatedRouteSnapshot;

    const val = runGuard(dummyRoute);
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/auth/login']);
    expect(val).toEqual({ url: '/auth/login' } as unknown as UrlTree);
  });

  it('should allow authenticated non-admin user on non-admin route', async () => {
    authServiceMock.user.set(standardUser);
    const dummyRoute = { data: {} } as ActivatedRouteSnapshot;

    const val = runGuard(dummyRoute);
    expect(val).toBe(true);
  });

  it('should redirect non-admin user accessing adminOnly route to root /', async () => {
    authServiceMock.user.set(standardUser);
    const adminRoute = { data: { adminOnly: true } } as unknown as ActivatedRouteSnapshot;

    const val = runGuard(adminRoute);
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/']);
    expect(val).toEqual({ url: '/' } as unknown as UrlTree);
  });

  it('should allow admin user on adminOnly route', async () => {
    authServiceMock.user.set(adminUser);
    const adminRoute = { data: { adminOnly: true } } as unknown as ActivatedRouteSnapshot;

    const val = runGuard(adminRoute);
    expect(val).toBe(true);
  });
});
