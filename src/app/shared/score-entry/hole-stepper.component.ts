import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputText } from 'primeng/inputtext';

import { HoleResultData } from '../hole-result.model';
import { isOutOfRange, OUT_OF_RANGE, SCORE_BOX, stepScore, typedScore } from './score-entry';

/**
 * One golfer's score on one hole, for entry on a phone: the name, a detail line ("21 so far"),
 * and minus, a box to type in, and plus. Minus or plus on an empty hole starts at par.
 */
@Component({
  selector: 'app-hole-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, InputText],
  template: `
    <div class="flex items-center gap-2 px-3 py-2">
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate font-semibold">{{ name() }}</span>
        <span class="text-xs text-muted-color">{{ detail() }}</span>
      </span>
      <p-button
        icon="pi pi-minus"
        [ariaLabel]="'One less for ' + name()"
        (onClick)="step(-1)"
        styleClass="h-12 w-12"
      />
      <input
        pInputText
        type="number"
        inputmode="numeric"
        min="1"
        class="h-12 w-14 text-xl font-semibold"
        [class]="box()"
        [attr.aria-label]="name() + ', hole ' + hole().number"
        [attr.aria-invalid]="outOfRange()"
        [ngModel]="hole().gross_score || null"
        (ngModelChange)="type($event)"
      />
      <p-button
        icon="pi pi-plus"
        [ariaLabel]="'One more for ' + name()"
        (onClick)="step(1)"
        styleClass="h-12 w-12"
      />
    </div>
  `,
})
export class HoleStepperComponent {
  /** The hole's result, changed in place as the score is entered. */
  readonly hole = input.required<HoleResultData>();
  readonly name = input.required<string>();
  readonly detail = input('');
  /** The score changed. */
  readonly changed = output<void>();

  protected outOfRange(): boolean {
    return isOutOfRange(this.hole());
  }

  protected box(): string {
    return SCORE_BOX + (this.outOfRange() ? ' ' + OUT_OF_RANGE : '');
  }

  protected step(delta: 1 | -1): void {
    stepScore(this.hole(), delta);
    this.changed.emit();
  }

  protected type(value: number | string | null): void {
    this.hole().gross_score = typedScore(value);
    this.changed.emit();
  }
}
