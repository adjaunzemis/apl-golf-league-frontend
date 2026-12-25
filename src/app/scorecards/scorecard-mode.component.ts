import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SelectButton } from 'primeng/selectbutton';

export type ScorecardMode = 'match' | 'any';

const ROUTES: Record<ScorecardMode, string> = {
  match: '/flight-scorecard',
  any: '/scorecard',
};

/** Switches the print page between a flight match's card and a card of any golfers (#409). */
@Component({
  selector: 'app-scorecard-mode',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, SelectButton],
  template: `
    <span class="sr-only" id="scorecard-mode-label">Scorecard for</span>
    <p-selectbutton
      [options]="modes"
      optionLabel="label"
      optionValue="value"
      [allowEmpty]="false"
      ariaLabelledBy="scorecard-mode-label"
      [ngModel]="mode()"
      (ngModelChange)="select($event)"
    />
  `,
})
export class ScorecardModeComponent {
  private readonly router = inject(Router);

  readonly mode = input.required<ScorecardMode>();

  protected readonly modes = [
    { label: 'Flight match', value: 'match' },
    { label: 'Any golfers', value: 'any' },
  ];

  select(mode: ScorecardMode): void {
    if (mode !== this.mode()) {
      void this.router.navigate([ROUTES[mode]]);
    }
  }
}
