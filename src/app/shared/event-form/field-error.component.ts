import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';

/**
 * A field's error under it (#415). Point the field at it with `aria-describedby` and the same
 * `id`, so screen readers read the error with the field. The region is always there, so a new
 * error is announced.
 */
@Component({
  selector: 'app-field-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <small class="text-sm text-red-600 dark:text-red-400" [id]="id()" aria-live="polite">
      @if (show()) {
        {{ message() }}
      }
    </small>
  `,
})
export class FieldErrorComponent {
  readonly message = input.required<string>();
  readonly id = input.required<string>();
  /** Bind it in the form's template (e.g. `[show]="shows('name')"`), so it updates with the form. */
  readonly show = input(false);
}

/** A field's error shows once the field is touched and invalid. */
export function showsError(control: AbstractControl | null | undefined): boolean {
  return !!control && control.touched && control.invalid;
}
