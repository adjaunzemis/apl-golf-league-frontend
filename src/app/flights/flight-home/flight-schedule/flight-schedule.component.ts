import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';
import { CardModule } from 'primeng/card';
import { TabsModule } from 'primeng/tabs';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { FlightScheduleWeeklyComponent } from './flight-schedule-weekly/flight-schedule-weekly.component';
import { FlightScheduleMatrixComponent } from './flight-schedule-matrix/flight-schedule-matrix.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

@Component({
  selector: 'app-flight-schedule',
  templateUrl: './flight-schedule.component.html',
  styleUrl: './flight-schedule.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CardModule,
    FlightScheduleWeeklyComponent,
    FlightScheduleMatrixComponent,
    TabsModule,
    TableSkeletonComponent,
  ],
})
export class FlightScheduleComponent {
  /** `undefined` while loading. */
  readonly info = input<FlightInfo>();
  /** `undefined` while loading. */
  readonly matches = input<MatchSummary[]>();

  /** Info and matches together, once both have loaded. */
  readonly schedule = computed(() => {
    const info = this.info();
    const matches = this.matches();
    return info && matches ? { info, matches } : undefined;
  });

  readonly currentWeek = computed(() => {
    const info = this.info();
    return info ? this.getWeekForDate(info, new Date()) : 1;
  });

  private getWeekForDate(info: FlightInfo, date: Date): number {
    if (date < info.start_date) {
      return 1;
    } else {
      for (let week = info.weeks; week > 1; week--) {
        const weekStartDate = new Date(info.start_date);
        weekStartDate.setDate(weekStartDate.getDate() + (week - 1) * 7);
        if (date >= weekStartDate) {
          return week;
        }
      }
    }
    return 1; // fall-through case, shouldn't be reachable
  }
}
