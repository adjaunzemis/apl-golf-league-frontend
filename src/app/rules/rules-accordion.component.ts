import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { AccordionModule } from 'primeng/accordion';

import { RulesSectionComponent } from './rules-section.component';
import { RulesSection } from './rules';

/**
 * Rules sections as an accordion, for phones: in the rules dialog, and in league home's Rules tab
 * (#396). `value` is the open section's id.
 */
@Component({
  selector: 'app-rules-accordion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AccordionModule, RulesSectionComponent],
  host: { class: 'block' },
  template: `
    <p-accordion [value]="value()" (valueChange)="open($event)">
      @for (section of sections(); track section.id) {
        <p-accordion-panel [value]="section.id">
          <p-accordion-header class="px-4 py-3">{{ section.title }}</p-accordion-header>
          <p-accordion-content>
            <app-rules-section [section]="section.id" />
          </p-accordion-content>
        </p-accordion-panel>
      }
    </p-accordion>
  `,
})
export class RulesAccordionComponent {
  readonly sections = input.required<readonly RulesSection[]>();
  /** The open section; `undefined` with all of them closed. */
  readonly value = model<string>();

  protected open(id: unknown): void {
    this.value.set(typeof id === 'string' ? id : undefined);
  }
}
