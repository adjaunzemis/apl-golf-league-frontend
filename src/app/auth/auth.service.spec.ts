import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';

import { AuthResponseData, AuthService } from './auth.service';
import { NotificationService } from '../notifications/notification.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { User } from '../shared/user.model';

const STORAGE_KEY = 'aplGolfUserData';

const response: AuthResponseData = {
  id: 3,
  username: 'pat',
  email: 'pat@example.com',
  name: 'Pat',
  disabled: false,
  is_admin: true,
  edit_flights: true,
  edit_tournaments: false,
  edit_payments: false,
  access_token: 'token-123',
  access_token_expires_in: 3600,
  token_type: 'bearer',
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let showInfo: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
    localStorage.clear();
    showInfo = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: NotificationService, useValue: { showInfo } }],
    });
    ({ service, http } = setupServiceTest(AuthService));
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
    localStorage.clear();
  });

  describe('login', () => {
    it('POSTs form-encoded credentials and publishes the user', () => {
      service.login('pat', 'secret').subscribe();
      const req = http.expectOne(api('users/token'));
      expect(req.request.method).toBe('POST');
      expect(req.request.body.toString()).toBe('username=pat&password=secret&grant_type=password');
      req.flush(response);

      const user = service.user.value as User;
      expect(user.username).toBe('pat');
      expect(user.is_admin).toBe(true);
      expect(user.token).toBe('token-123');
      expect(localStorage.getItem(STORAGE_KEY)).toContain('token-123');
    });

    it('logs out automatically when the token expires', () => {
      service.login('pat', 'secret').subscribe();
      http.expectOne(api('users/token')).flush(response);

      vi.advanceTimersByTime(3600 * 1000 - 1);
      expect(service.user.value).not.toBeNull();
      vi.advanceTimersByTime(1);
      expect(service.user.value).toBeNull();
      expect(navigate).toHaveBeenCalledWith(['/auth/login']);
    });
  });

  describe('autoLogin', () => {
    function storeUser(expiresAt: Date): void {
      const user = new User(
        3,
        'pat',
        'e',
        'Pat',
        false,
        false,
        false,
        false,
        false,
        'tok',
        expiresAt,
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    }

    it('does nothing when no user is stored', () => {
      service.autoLogin();
      expect(service.user.value).toBeNull();
    });

    it('restores a stored user whose token is still valid, and schedules logout', () => {
      storeUser(new Date('2026-06-01T13:00:00Z'));
      service.autoLogin();
      expect(service.user.value?.username).toBe('pat');

      vi.advanceTimersByTime(60 * 60 * 1000);
      expect(service.user.value).toBeNull();
    });

    it('ignores a stored user whose token has expired', () => {
      storeUser(new Date('2026-06-01T11:00:00Z'));
      service.autoLogin();
      expect(service.user.value).toBeNull();
    });
  });

  it('logout: clears the user and storage, cancels the timer, navigates and notifies', () => {
    service.login('pat', 'secret').subscribe();
    http.expectOne(api('users/token')).flush(response);

    service.logout();
    expect(service.user.value).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
    expect(showInfo).toHaveBeenCalledTimes(1);

    // The expiry timer was cancelled, so it doesn't log out (and notify) a second time.
    vi.advanceTimersByTime(3600 * 1000);
    expect(showInfo).toHaveBeenCalledTimes(1);
  });

  it('changePassword: POSTs the old password and the new one as client_secret', () => {
    service.changePassword('pat', 'old', 'new').subscribe();
    const req = http.expectOne(api('users/change-password'));
    expect(req.request.body.toString()).toBe(
      'username=pat&password=old&client_secret=new&grant_type=password',
    );
    req.flush({});
  });
});
