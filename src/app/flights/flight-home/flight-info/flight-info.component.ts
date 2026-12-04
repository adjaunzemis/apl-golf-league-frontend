import { Component, Input, ChangeDetectionStrategy, input, output } from '@angular/core';
import { DatePipe, LowerCasePipe } from '@angular/common';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';

import { FlightInfo } from 'src/app/shared/flight.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-flight-info',
  templateUrl: './flight-info.component.html',
  styleUrl: './flight-info.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LowerCasePipe, CardModule, SkeletonModule, SectionErrorComponent],
})
export class FlightInfoComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  @Input() info: FlightInfo | undefined;

  getAddressLine1(): string {
    if (!this.info?.address) {
      return '';
    }
    return this.info.address.split(',')[0];
  }

  getAddressLine2(): string {
    if (!this.info?.address) {
      return '';
    }
    return this.info.address.split(',').slice(1).join(', ');
  }
}
