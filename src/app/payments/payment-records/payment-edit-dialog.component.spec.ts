import { TestBed } from '@angular/core/testing';

import { PaymentEditDialogComponent } from './payment-edit-dialog.component';
import { PaymentRecord } from './payment-records';

describe('PaymentEditDialogComponent', () => {
  const payment = {
    id: 4,
    golfer_name: 'Drew Lawson',
    type: 'Flight Dues',
    year: 2026,
    amount_due: 40,
    amount_paid: 0,
    is_paid: false,
    method: '',
    comment: '',
  } as PaymentRecord;

  const setup = () => {
    const fixture = TestBed.createComponent(PaymentEditDialogComponent);
    fixture.componentRef.setInput('payment', payment);
    fixture.detectChanges();
    const saved: PaymentRecord[] = [];
    fixture.componentInstance.save.subscribe((p) => saved.push(p));
    return { fixture, dialog: fixture.componentInstance, saved };
  };

  it('fills the form from the payment', () => {
    const { dialog } = setup();
    expect(dialog.form.getRawValue()).toEqual({
      amount_due: 40,
      amount_paid: 0,
      is_paid: false,
      method: null,
      comment: '',
    });
  });

  it('saves the payment with the changes', () => {
    const { dialog, saved } = setup();
    dialog.form.patchValue({
      amount_paid: 40,
      is_paid: true,
      method: 'Cash Or Check',
      comment: 'Check 1058',
    });
    dialog.submit();
    expect(saved).toEqual([
      {
        ...payment,
        amount_paid: 40,
        is_paid: true,
        method: 'Cash Or Check',
        comment: 'Check 1058',
      },
    ]);
  });

  it('blocks a negative or missing amount', () => {
    const { dialog, saved } = setup();
    dialog.form.patchValue({ amount_paid: -5 });
    dialog.submit();
    dialog.form.patchValue({ amount_paid: 0, amount_due: null });
    dialog.submit();
    expect(saved).toEqual([]);
  });

  it("doesn't save twice while a save is in flight", () => {
    const { fixture, dialog, saved } = setup();
    fixture.componentRef.setInput('saving', true);
    dialog.submit();
    expect(saved).toEqual([]);
  });
});
