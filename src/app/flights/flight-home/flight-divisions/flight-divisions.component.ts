import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { FlightDivision } from 'src/app/shared/flight.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

@Component({
  selector: 'app-flight-divisions',
  templateUrl: './flight-divisions.component.html',
  styleUrl: './flight-divisions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, TableModule, TableSkeletonComponent],
})
export class FlightDivisionsComponent {
  /** `undefined` while loading. */
  readonly divisions = input<FlightDivision[]>();
}
