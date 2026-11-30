import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { FlightDivision } from 'src/app/shared/flight.model';

@Component({
  selector: 'app-flight-divisions',
  templateUrl: './flight-divisions.component.html',
  styleUrl: './flight-divisions.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, CardModule, TableModule],
})
export class FlightDivisionsComponent {
  readonly divisions = input.required<FlightDivision[]>();
}
