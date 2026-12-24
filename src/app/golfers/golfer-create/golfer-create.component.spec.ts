import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DynamicDialogRef } from 'primeng/dynamicdialog';

import { GolferCreateComponent } from './golfer-create.component';
import { GolferAffiliation } from '../../shared/golfer.model';

describe('GolferCreateComponent', () => {
  let fixture: ComponentFixture<GolferCreateComponent>;
  let component: GolferCreateComponent;
  let dialogRef: { close: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    dialogRef = { close: vi.fn() };
    TestBed.configureTestingModule({
      imports: [GolferCreateComponent],
      providers: [{ provide: DynamicDialogRef, useValue: dialogRef }],
    });
    fixture = TestBed.createComponent(GolferCreateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const fill = (values: Partial<{ name: string; email: string; phone: string }>) => {
    const c = component.newGolferFormGroup.controls;
    c.nameControl.setValue(values.name ?? 'jane doe');
    c.emailControl.setValue(values.email ?? 'jane@example.com');
    c.phoneControl.setValue(values.phone ?? '');
  };

  it('starts invalid, with APL Employee as the default affiliation', () => {
    expect(component.newGolferFormGroup.valid).toBe(false);
    expect(component.newGolferFormGroup.controls.affiliationControl.value).toBe(
      GolferAffiliation.APL_EMPLOYEE,
    );
  });

  it('requires a name', () => {
    fill({ name: '' });
    expect(component.newGolferFormGroup.controls.nameControl.hasError('required')).toBe(true);
    component.onSubmit();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'required'],
    ['ab', 'minlength'],
    ['x'.repeat(26), 'maxlength'],
    ['Jane #1', 'pattern'],
  ])('rejects name %j (%s)', (name, error) => {
    fill({ name });
    expect(component.newGolferFormGroup.controls.nameControl.hasError(error)).toBe(true);
  });

  it('disables Register until the form is valid', () => {
    const submit = (): HTMLButtonElement =>
      fixture.nativeElement.querySelector('button[type="submit"]');
    expect(submit().disabled).toBe(true);
    fill({});
    fixture.detectChanges();
    expect(submit().disabled).toBe(false);
  });

  it('shows a message for a touched invalid email', () => {
    fill({ email: 'nope' });
    component.newGolferFormGroup.controls.emailControl.markAsTouched();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Enter a valid email address.');
  });

  it.each(['', 'not-an-email', ' jane@example.com '])('rejects email %j', (email) => {
    fill({ email });
    expect(component.newGolferFormGroup.valid).toBe(false);
    component.onSubmit();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('does not require a phone number', () => {
    fill({ phone: '' });
    expect(component.newGolferFormGroup.valid).toBe(true);
  });

  it('closes with the golfer, capitalising the name and trimming fields', () => {
    fill({ name: 'jane van doe ', email: 'jane@example.com', phone: ' 555-1234 ' });
    component.onSubmit();
    expect(dialogRef.close).toHaveBeenCalledWith({
      id: -1,
      name: 'Jane Van Doe',
      affiliation: GolferAffiliation.APL_EMPLOYEE,
      email: 'jane@example.com',
      phone: '555-1234',
    });
  });

  it('closes with no data on cancel', () => {
    component.onCancel();
    expect(dialogRef.close).toHaveBeenCalledWith();
  });
});
