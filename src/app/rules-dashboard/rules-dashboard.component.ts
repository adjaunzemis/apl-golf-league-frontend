import { Component, ChangeDetectionStrategy } from '@angular/core';

import { RouterModule } from '@angular/router';

import { AccordionModule } from 'primeng/accordion';
import { CardModule } from 'primeng/card';
import { TabsModule } from 'primeng/tabs';

@Component({
  selector: 'app-rules-dashboard',
  templateUrl: './rules-dashboard.component.html',
  styleUrl: './rules-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, AccordionModule, CardModule, TabsModule],
})
export class RulesDashboardComponent {}
