import type { Mock, MockedObject } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { WritableSignal, signal } from '@angular/core';
import { of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { LoginComponent } from './login.component';
import { AuthService } from '../auth.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { User } from 'src/app/shared/user.model';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let authServiceMock: {
    user: WritableSignal<User | null>;
    login: Mock;
    logout: Mock;
  };
  let notificationServiceMock: Pick<MockedObject<NotificationService>, 'showSuccess' | 'showError'>;
  let userSubject: WritableSignal<User | null>;

  const futureDate = new Date(Date.now() + 3600 * 1000);
  const mockUser = new User(
    1,
    'golfer1',
    'g@a.com',
    'Tiger Woods',
    false,
    false,
    false,
    false,
    false,
    'tkn',
    futureDate,
  );

  beforeEach(async () => {
    userSubject = signal<User | null>(null);

    authServiceMock = {
      user: userSubject,
      login: vi
        .fn()
        .mockName('login')
        .mockImplementation(() => {
          userSubject.set(mockUser);
          return of({}).pipe(delay(0));
        }),
      logout: vi.fn().mockName('logout'),
    };

    notificationServiceMock = {
      showSuccess: vi.fn().mockName('NotificationService.showSuccess'),
      showError: vi.fn().mockName('NotificationService.showError'),
    };

    await TestBed.configureTestingModule({
      imports: [LoginComponent, ReactiveFormsModule],
    })
      .overrideComponent(LoginComponent, {
        set: {
          providers: [
            { provide: AuthService, useValue: authServiceMock },
            { provide: NotificationService, useValue: notificationServiceMock },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('is a form password managers can fill in', () => {
    const el = fixture.nativeElement as HTMLElement;
    const form = el.querySelector('form');
    expect(form?.querySelector('#username')?.getAttribute('autocomplete')).toBe('username');
    expect(form?.querySelector('#password')?.getAttribute('autocomplete')).toBe('current-password');
    expect(form?.querySelector('#password')?.getAttribute('type')).toBe('password');
    expect(form?.querySelector('button[type="submit"]')?.textContent).toContain('Login');
  });

  it('logs in when the form is submitted, e.g. with Enter', () => {
    component.loginFormGroup.setValue({ usernameControl: 'golfer1', passwordControl: 'pw' });
    (fixture.nativeElement as HTMLElement)
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));
    expect(authServiceMock.login).toHaveBeenCalledWith('golfer1', 'pw');
  });

  it('should initialize with invalid form', () => {
    expect(component.loginFormGroup.valid).toBe(false);
  });

  it('should not call login when form is invalid', () => {
    component.onLogin();
    expect(authServiceMock.login).not.toHaveBeenCalled();
  });

  it('should call login, show notification, and reset form when submitted with valid credentials', async () => {
    vi.useFakeTimers();
    component.loginFormGroup.controls.usernameControl.setValue('golfer1');
    component.loginFormGroup.controls.passwordControl.setValue('password123');
    expect(component.loginFormGroup.valid).toBe(true);

    component.onLogin();
    await vi.runAllTimersAsync();

    expect(authServiceMock.login).toHaveBeenCalledWith('golfer1', 'password123');
    expect(notificationServiceMock.showSuccess).toHaveBeenCalledWith(
      'Login Successful',
      "Successfully logged in as user 'golfer1'!",
      5000,
    );
    expect(component.loginFormGroup.controls.usernameControl.value).toBeNull();
  });

  it('should return n/a when user is logged out', () => {
    expect(component.isLoggedIn()).toBe(false);
    expect(component.getLoggedInUsername()).toBe('n/a');
    expect(component.getLoggedInName()).toBe('n/a');
  });

  it('should return user info when user is logged in', () => {
    userSubject.set(mockUser);
    expect(component.isLoggedIn()).toBe(true);
    expect(component.getLoggedInUsername()).toBe('golfer1');
    expect(component.getLoggedInName()).toBe('Tiger Woods');
  });

  it('should trigger logout on AuthService when onLogout is called', () => {
    component.onLogout();
    expect(authServiceMock.logout).toHaveBeenCalled();
  });
});
