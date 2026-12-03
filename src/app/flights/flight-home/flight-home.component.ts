import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';

import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { FlightInfoComponent } from './flight-info/flight-info.component';
import { FlightDivisionsComponent } from './flight-divisions/flight-divisions.component';
import { FlightStandingsComponent } from './flight-standings/flight-standings.component';
import { FlightTeamsComponent } from './flight-teams/flight-teams.component';
import { FlightScheduleComponent } from './flight-schedule/flight-schedule.component';
import { FlightsService } from '../flights.service';
import {
  FlightDivision,
  FlightInfo,
  FlightStandings,
  FlightStatistics,
  FlightTeam,
  FlightGolfer,
} from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { FlightStatisticsComponent } from './flight-statistics/flight-statistics.component';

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
export class FlightHomeComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  info: FlightInfo | undefined;
  divisions: FlightDivision[] | undefined;
  teams: FlightTeam[] | undefined;
  substitutes: FlightGolfer[] | undefined;
  standings: FlightStandings | undefined;
  statistics: FlightStatistics | undefined;
  matches: MatchSummary[] | undefined;

  private route = inject(ActivatedRoute);

  private flightsService = inject(FlightsService);
  private infoSub: Subscription;
  private teamsSub: Subscription;
  private substitutesSub: Subscription;
  private standingsSub: Subscription;
  private statisticsSub: Subscription;
  private matchesSub: Subscription;
  private divisionsSub: Subscription;

  ngOnInit(): void {
    this.infoSub = this.flightsService.getInfoUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.info = result;
    });
    // Playoff flights hide standings (TODO: add a playoff bracket component). Subscribe up front
    // anyway, so standings that arrive before the info aren't missed.
    this.standingsSub = this.flightsService.getStandingsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.standings = result;
    });
    this.divisionsSub = this.flightsService.getDivisionsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.divisions = result;
    });
    this.teamsSub = this.flightsService.getTeamsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.teams = result;
    });
    this.substitutesSub = this.flightsService.getSubstitutesUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.substitutes = result;
    });
    this.statisticsSub = this.flightsService.getStatisticsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.statistics = result;
    });
    this.matchesSub = this.flightsService.getMatchesUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.matches = result;
    });

    this.route.queryParams.subscribe((params) => {
      this.cdr.markForCheck();
      if (params && params.id) {
        console.log('[FlightHomeComponent] Processing route with query parameter: id=' + params.id);
        const flightId = params.id;

        // Back to "not loaded" so each section shows its skeleton until its own data arrives.
        this.info = undefined;
        this.divisions = undefined;
        this.teams = undefined;
        this.substitutes = undefined;
        this.standings = undefined;
        this.statistics = undefined;
        this.matches = undefined;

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

  ngOnDestroy(): void {
    this.infoSub.unsubscribe();
    this.divisionsSub.unsubscribe();
    this.teamsSub.unsubscribe();
    this.substitutesSub.unsubscribe();
    this.standingsSub.unsubscribe();
    this.statisticsSub.unsubscribe();
    this.matchesSub.unsubscribe();
  }

  /** Playoff flights have no standings table. Unknown (false) until the info loads. */
  isPlayoff(): boolean {
    return !!this.info?.name.toLowerCase().includes('playoff');
  }
}
