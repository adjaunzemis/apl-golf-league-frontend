import { Component, ChangeDetectionStrategy } from '@angular/core';

import { AccordionModule } from 'primeng/accordion';
import { CardModule } from 'primeng/card';
import { TabsModule } from 'primeng/tabs';

import { RulesSectionComponent } from '../rules/rules-section.component';
import {
  PARTICIPATION_AGREEMENT,
  RULES_GROUPS,
  RULES_SECTIONS,
  RULES_UPDATED,
  RulesGroup,
} from '../rules/rules';

@Component({
  selector: 'app-rules-dashboard',
  templateUrl: './rules-dashboard.component.html',
  styleUrl: './rules-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AccordionModule, CardModule, TabsModule, RulesSectionComponent],
})
export class RulesDashboardComponent {
  protected readonly groups = RULES_GROUPS;
  protected readonly updated = RULES_UPDATED;
  protected readonly participationAgreement = PARTICIPATION_AGREEMENT;

  protected sectionsOf(group: RulesGroup) {
    return RULES_SECTIONS.filter((section) => section.group === group);
  }
}
