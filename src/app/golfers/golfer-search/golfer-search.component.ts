import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { CardModule } from 'primeng/card';
import { TableModule, TableRowSelectEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';

import { GolfersService } from '../golfers.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { TableSkeletonComponent } from '../../shared/skeleton/table-skeleton.component';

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
  ],
})
export class GolferSearchComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  isLoading = true;

  golfers: Golfer[] = [];
  private golfersSub: Subscription;

  affiliations!: GolferAffiliation[];

  private golfersService = inject(GolfersService);
  private router = inject(Router);

  ngOnInit(): void {
    this.affiliations = [
      GolferAffiliation.APL_EMPLOYEE,
      GolferAffiliation.APL_RETIREE,
      GolferAffiliation.APL_FAMILY,
      GolferAffiliation.NON_APL_EMPLOYEE,
    ];

    this.golfersSub = this.golfersService.getAllGolfersUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.golfers = [...result];
      this.isLoading = false;
    });

    this.golfersService.getAllGolfers();
  }

  ngOnDestroy(): void {
    this.golfersSub.unsubscribe();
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
    console.log(`[GolferSearchComponent] Selected golfer: ${selectedGolfer.name}`);

    const queryParams = { id: selectedGolfer.id };
    this.router.navigate([`/golfer`], { queryParams });
  }
}
