import { Component, computed, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';

import { ActivatedRoute } from '@angular/router';

import { FlightInfoComponent } from './flight-info/flight-info.component';
import { FlightDivisionsComponent } from './flight-divisions/flight-divisions.component';
import { FlightStandingsComponent } from './flight-standings/flight-standings.component';
import { FlightTeamsComponent } from './flight-teams/flight-teams.component';
import { FlightScheduleComponent } from './flight-schedule/flight-schedule.component';
import { FlightsService } from '../flights.service';
import { FlightStatisticsComponent } from './flight-statistics/flight-statistics.component';

import { LoggerService } from 'src/app/shared/logger.service';

@Component({
  selector: 'app-flight-home',
  templateUrl: './flight-home.component.html',
  styleUrl: './flight-home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FlightInfoComponent,
    FlightDivisionsComponent,
    FlightStandingsComponent,
    FlightStatisticsComponent,
    FlightTeamsComponent,
    FlightScheduleComponent,
  ],
})
export class FlightHomeComponent implements OnInit {
  private log = inject(LoggerService).scoped('FlightHomeComponent');
  private route = inject(ActivatedRoute);
  private flightsService = inject(FlightsService);

  // Each section reads its own request's state, so it shows a skeleton, its data or an error.
  readonly info = this.flightsService.info;
  readonly divisions = this.flightsService.divisions;
  readonly teams = this.flightsService.teams;
  readonly substitutes = this.flightsService.substitutes;
  readonly standings = this.flightsService.standings;
  readonly statistics = this.flightsService.statistics;
  readonly matches = this.flightsService.matches;

  /** The schedule needs both the flight's info (weeks, dates) and its matches. */
  readonly scheduleError = computed(() => this.info.error() || this.matches.error());

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      if (params && params.id) {
        this.log.debug('Processing route with query parameter: id=' + params.id);
        const flightId = params.id;

        // Each request clears its section, so it shows its skeleton until its own data arrives.
        this.flightsService.getInfo(flightId);
        this.flightsService.getDivisions(flightId);
        this.flightsService.getTeams(flightId);
        this.flightsService.getSubstitutes(flightId);
        this.flightsService.getStandings(flightId);
        this.flightsService.getStatistics(flightId);
        this.flightsService.getMatches(flightId);
      }
    });
  }

  /** Retries whichever of the schedule's two requests failed. */
  retrySchedule(): void {
    if (this.info.error()) this.info.retry();
    if (this.matches.error()) this.matches.retry();
  }

  /** Playoff flights have no standings table (TODO: add a playoff bracket). False until known. */
  isPlayoff(): boolean {
    return !!this.info.value()?.name.toLowerCase().includes('playoff');
  }
}
