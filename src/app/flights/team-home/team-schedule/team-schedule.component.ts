import { Component, ChangeDetectionStrategy, computed, input, output } from '@angular/core';

import { FlightScheduleWeeklyComponent } from '../../flight-home/flight-schedule/flight-schedule-weekly/flight-schedule-weekly.component';
import { MatchSummary } from 'src/app/shared/match.model';

import { CardModule } from 'primeng/card';
import { FlightInfo } from 'src/app/shared/flight.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-team-schedule',
  templateUrl: './team-schedule.component.html',
  styleUrl: './team-schedule.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CardModule,
    FlightScheduleWeeklyComponent,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class TeamScheduleComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly flightInfo = input<FlightInfo>();
  /** `undefined` while loading. */
  readonly matches = input<MatchSummary[]>();

  /** Info and matches together, once both have loaded. */
  readonly schedule = computed(() => {
    const info = this.flightInfo();
    const matches = this.matches();
    return info && matches ? { info, matches } : undefined;
  });

  readonly currentWeek = computed(() => {
    const info = this.flightInfo();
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
