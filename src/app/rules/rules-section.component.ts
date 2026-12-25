import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The text of one section of the rules or bylaws, moved as it was from the old rules card
 * (#392). The rules dialog, the league home's rules card and a phone's Rules tab all show it.
 */
@Component({
  selector: 'app-rules-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rules-section.component.html',
})
export class RulesSectionComponent {
  /** A `RulesSection` id from `rules.ts`. */
  readonly section = input.required<string>();
}
