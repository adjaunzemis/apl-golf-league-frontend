import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';

import { PAYMENT_METHODS, PaymentRecord } from './payment-records';

/**
 * Edits one golfer's payment (#413): amounts, status, method and comment, the fields the old
 * table rows edited. Full screen on a phone. The page saves it and closes it once saved.
 */
@Component({
  selector: 'app-payment-edit-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
  ],
  template: `
    <p-dialog
      [visible]="!!payment()"
      (visibleChange)="!$event && closed.emit()"
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [style]="{ width: '30rem' }"
      [breakpoints]="{ '640px': '100vw' }"
      styleClass="max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
    >
      <ng-template #header let-labelId="ariaLabelledBy">
        <div>
          <h2 class="text-xl font-semibold" [id]="labelId">{{ payment()?.golfer_name }}</h2>
          <p class="text-sm text-muted-color">{{ payment()?.type }}, {{ payment()?.year }}</p>
        </div>
      </ng-template>

      <form
        id="payment-edit-form"
        class="flex flex-col gap-4"
        [formGroup]="form"
        (ngSubmit)="submit()"
        novalidate
      >
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-1">
            <label class="text-sm font-medium" for="payment-due">Amount due</label>
            <p-inputnumber
              inputId="payment-due"
              formControlName="amount_due"
              mode="currency"
              currency="USD"
              locale="en-US"
              [min]="0"
              inputStyleClass="w-full"
            />
          </div>
          <div class="flex flex-col gap-1">
            <label class="text-sm font-medium" for="payment-paid">Amount paid</label>
            <p-inputnumber
              inputId="payment-paid"
              formControlName="amount_paid"
              mode="currency"
              currency="USD"
              locale="en-US"
              [min]="0"
              inputStyleClass="w-full"
            />
          </div>
          <small class="col-span-2 text-sm text-red-600 dark:text-red-400" aria-live="polite">
            @if (touched() && form.invalid) {
              Enter both amounts, $0 or more
            }
          </small>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium" id="payment-status-label">Status</span>
          <p-selectbutton
            formControlName="is_paid"
            [options]="statusOptions"
            optionLabel="label"
            optionValue="value"
            [allowEmpty]="false"
            ariaLabelledBy="payment-status-label"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm font-medium" for="payment-method">Method</label>
          <p-select
            inputId="payment-method"
            ariaLabel="Method"
            formControlName="method"
            [options]="methods"
            placeholder="No method"
            [showClear]="true"
            appendTo="body"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-sm font-medium" for="payment-comment">Comment</label>
          <input pInputText id="payment-comment" formControlName="comment" />
        </div>
      </form>

      <ng-template #footer>
        <div class="flex w-full justify-end gap-2">
          <p-button label="Cancel" severity="secondary" (onClick)="closed.emit()" />
          <p-button label="Save" type="submit" form="payment-edit-form" [loading]="saving()" />
        </div>
      </ng-template>
    </p-dialog>
  `,
})
export class PaymentEditDialogComponent {
  /** The payment to edit; the dialog is open while it's set. */
  readonly payment = input<PaymentRecord | null>(null);
  readonly saving = input(false);
  /** The payment with the form's changes, to save. */
  readonly save = output<PaymentRecord>();
  readonly closed = output<void>();

  protected readonly methods = [...PAYMENT_METHODS];
  protected readonly statusOptions = [
    { label: 'Paid', value: true },
    { label: 'Unpaid', value: false },
  ];

  readonly form = new FormBuilder().group({
    amount_due: [0 as number | null, [Validators.required, Validators.min(0)]],
    amount_paid: [0 as number | null, [Validators.required, Validators.min(0)]],
    is_paid: [false],
    method: [null as string | null],
    comment: [''],
  });
  protected readonly touched = signal(false);

  constructor() {
    // Start from the payment each time the dialog opens
    effect(() => {
      const payment = this.payment();
      if (payment) {
        this.touched.set(false);
        this.form.reset({
          amount_due: payment.amount_due,
          amount_paid: payment.amount_paid,
          is_paid: payment.is_paid,
          method: payment.method || null,
          comment: payment.comment ?? '',
        });
      }
    });
  }

  submit(): void {
    const payment = this.payment();
    this.touched.set(true);
    if (!payment || this.form.invalid || this.saving()) {
      return;
    }
    const value = this.form.getRawValue();
    this.save.emit({
      ...payment,
      amount_due: value.amount_due ?? 0,
      amount_paid: value.amount_paid ?? 0,
      is_paid: !!value.is_paid,
      method: value.method ?? '',
      comment: value.comment ?? '',
    });
  }
}
