import { Component, OnInit, inject, ChangeDetectionStrategy, computed } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CardModule } from 'primeng/card';
import { TableModule, TableRowSelectEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';

import { GolfersService } from '../golfers.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { TableSkeletonComponent } from '../../shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from '../../shared/section-error/section-error.component';

import { LoggerService } from 'src/app/shared/logger.service';

@Component({
  selector: 'app-golfer-search',
  templateUrl: './golfer-search.component.html',
  styleUrl: './golfer-search.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LowerCasePipe,
    FormsModule,
    CardModule,
    TableModule,
    TagModule,
    TableSkeletonComponent,
    InputTextModule,
    SectionErrorComponent,
  ],
})
export class GolferSearchComponent implements OnInit {
  private log = inject(LoggerService).scoped('GolferSearchComponent');
  private golfersService = inject(GolfersService);
  private router = inject(Router);

  readonly allGolfers = this.golfersService.allGolfers;
  /** A copy for the table, which sorts its rows in place. */
  readonly golfers = computed(() => [...(this.allGolfers.value() ?? [])]);

  affiliations!: GolferAffiliation[];

  ngOnInit(): void {
    this.affiliations = [
      GolferAffiliation.APL_EMPLOYEE,
      GolferAffiliation.APL_RETIREE,
      GolferAffiliation.APL_FAMILY,
      GolferAffiliation.NON_APL_EMPLOYEE,
    ];

    this.golfersService.getAllGolfers();
  }

  getAffiliationColor(affiliation: GolferAffiliation) {
    switch (affiliation) {
      case GolferAffiliation.APL_EMPLOYEE:
        return 'info';
      case GolferAffiliation.APL_RETIREE:
        return 'success';
      case GolferAffiliation.APL_FAMILY:
        return 'warn';
      case GolferAffiliation.NON_APL_EMPLOYEE:
        return 'danger';
    }
  }

  getTarget(target: EventTarget | null): HTMLInputElement {
    return target as HTMLInputElement;
  }

  onRowSelect(event: TableRowSelectEvent): void {
    const selectedGolfer = event.data as Golfer;
    this.log.debug(`Selected golfer: ${selectedGolfer.name}`);

    const queryParams = { id: selectedGolfer.id };
    this.router.navigate([`/golfer`], { queryParams });
  }
}
