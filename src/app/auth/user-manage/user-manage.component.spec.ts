import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { UserManageComponent } from './user-manage.component';
import { AuthService } from '../auth.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';

describe('UserManageComponent', () => {
  let fixture: ComponentFixture<UserManageComponent>;
  let component: UserManageComponent;
  let authService: { changePassword: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  beforeEach(() => {
    authService = { changePassword: vi.fn(() => of({})) };
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      imports: [UserManageComponent],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    fixture = TestBed.createComponent(UserManageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const fill = (newPassword = 'new-pass', confirm = newPassword) =>
    component.manageFormGroup.setValue({
      usernameControl: 'golfer1',
      currentPasswordControl: 'old-pass',
      newPasswordControl: newPassword,
      confirmNewPasswordControl: confirm,
    });

  const submitButton = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('p-button button, button');

  it('starts invalid with the submit button disabled', () => {
    expect(component.manageFormGroup.valid).toBe(false);
    expect(submitButton().disabled).toBe(true);
  });

  it('flags mismatched new passwords', () => {
    fill('new-pass', 'different');
    expect(component.manageFormGroup.hasError('passwordMismatch')).toBe(true);
    component.onSubmit();
    expect(authService.changePassword).not.toHaveBeenCalled();
  });

  it('enables submit when every field is filled and the passwords match', () => {
    fill();
    fixture.detectChanges();
    expect(component.manageFormGroup.valid).toBe(true);
    expect(submitButton().disabled).toBe(false);
  });

  it('changes the password, confirms and resets the form', () => {
    fill();
    component.onSubmit();
    expect(authService.changePassword).toHaveBeenCalledWith('golfer1', 'old-pass', 'new-pass');
    expect(notifications.showSuccess).toHaveBeenCalled();
    expect(component.manageFormGroup.value.usernameControl).toBeNull();
  });

  it('shows the API reason when the change fails and keeps the form', () => {
    authService.changePassword.mockReturnValue(
      throwError(() => apiError('Incorrect password', 401)),
    );
    fill();
    component.onSubmit();
    expect(notifications.showError).toHaveBeenCalledWith(
      'Error',
      'Failed to change password: Incorrect password',
      5000,
    );
    expect(component.manageFormGroup.value.usernameControl).toBe('golfer1');
  });
});
