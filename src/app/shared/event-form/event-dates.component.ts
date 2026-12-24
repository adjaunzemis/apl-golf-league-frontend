import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  input,
} from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';

import { SIGNUP_WINDOW_ORDER, dateOrderWarnings } from '../date-validation';
import { FieldErrorComponent, showsError } from './field-error.component';
import { repaintOnFormEvents } from './event-form';

/**
 * The sign-up window and start of play, shared by the flight and tournament forms (#415). The
 * window must open before it closes (that blocks saving); unusual dates show as warnings.
 */
@Component({
  selector: 'app-event-dates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, DatePickerModule, FieldErrorComponent],
  host: { class: 'block' },
  template: `
    <div class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2" [formGroup]="form()">
      <div
        class="flex flex-col gap-1"
        [class.sm:col-span-2]="playFirst()"
        [class.sm:order-first]="playFirst()"
      >
        <label class="text-sm font-medium" [for]="id(playControl())">{{ playLabel() }}</label>
        <p-datepicker
          [inputId]="id(playControl())"
          [formControlName]="playControl()"
          [showIcon]="true"
          [showTime]="true"
          hourFormat="12"
          appendTo="body"
        />
        <app-field-error
          [id]="id(playControl()) + '-error'"
          [message]="playLabel() + ' is required'"
          [show]="shows(playControl())"
        />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-sm font-medium" [for]="id('signup_start_date')">Sign-ups open</label>
        <p-datepicker
          [inputId]="id('signup_start_date')"
          formControlName="signup_start_date"
          [showIcon]="true"
          [showTime]="true"
          hourFormat="12"
          appendTo="body"
        />
        <app-field-error
          [id]="id('signup_start_date') + '-error'"
          message="When sign-ups open is required"
          [show]="shows('signup_start_date')"
        />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-sm font-medium" [for]="id('signup_stop_date')">Sign-ups close</label>
        <p-datepicker
          [inputId]="id('signup_stop_date')"
          formControlName="signup_stop_date"
          [showIcon]="true"
          [showTime]="true"
          hourFormat="12"
          appendTo="body"
        />
        <app-field-error
          [id]="id('signup_stop_date') + '-error'"
          [message]="
            shows('signup_stop_date')
              ? 'When sign-ups close is required'
              : 'Must be on or after the day sign-ups open'
          "
          [show]="shows('signup_stop_date') || windowError()"
        />
      </div>
    </div>

    @if (warnings().length > 0) {
      <ul
        class="mt-3 flex flex-col gap-1 text-sm text-orange-700 dark:text-orange-300"
        role="status"
      >
        @for (warning of warnings(); track warning) {
          <li class="flex gap-2">
            <i class="pi pi-exclamation-triangle mt-0.5" aria-hidden="true"></i>{{ warning }}
          </li>
        }
      </ul>
    }
  `,
})
export class EventDatesComponent {
  /** The flight or tournament form, with `signup_start_date`, `signup_stop_date` and the play date. */
  readonly form = input.required<FormGroup>();
  /** The start-of-play control: `start_date` for flights, `date` for tournaments. */
  readonly playControl = input.required<string>();
  readonly playLabel = input.required<string>();
  /** A tournament's date comes first, across the row; a flight's first week comes last. */
  readonly playFirst = input(false);

  constructor() {
    repaintOnFormEvents(this.form, inject(ChangeDetectorRef), inject(DestroyRef));
  }

  protected id(control: string): string {
    return `event-${control}`;
  }

  protected shows(control: string): boolean {
    return showsError(this.form().get(control));
  }

  /** Once either sign-up date is touched, a window that closes before it opens. */
  protected windowError(): boolean {
    const form = this.form();
    const touched = form.get('signup_start_date')?.touched || form.get('signup_stop_date')?.touched;
    return !!touched && form.hasError(SIGNUP_WINDOW_ORDER);
  }

  protected warnings(): string[] {
    return dateOrderWarnings(this.form().getRawValue(), this.playControl());
  }
}
