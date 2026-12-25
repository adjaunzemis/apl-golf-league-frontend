import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import {
  FlightData,
  FlightInfo,
  FlightDivision,
  FlightCreate,
  FlightStandings,
  FlightTeam,
  FlightStatistics,
  FlightGolfer,
  FlightFreeAgentGolfer,
  FlightSeed,
} from '../shared/flight.model';
import { environment } from './../../environments/environment';
import { MatchSummary } from '../shared/match.model';
import { RequestState } from '../shared/request-state';

/** Options for a load: `keepValue` refreshes without going back to loading. */
interface LoadOptions {
  keepValue?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class FlightsService {
  private http = inject(HttpClient);

  private readonly _list = new RequestState<FlightInfo[]>();
  /** The season's flights, from `getList()`. One list is shared by every page that asks. */
  readonly list = this._list.asReadonly();

  private readonly _data = new RequestState<FlightData>();
  /** Full data (teams, matches) for the flight from `getData()`. */
  readonly data = this._data.asReadonly();

  // The flight page, team page and sign-up: one flight's sections, each loaded on its own.
  private readonly _info = new RequestState<FlightInfo>();
  readonly info = this._info.asReadonly();
  private readonly _divisions = new RequestState<FlightDivision[]>();
  readonly divisions = this._divisions.asReadonly();
  private readonly _teams = new RequestState<FlightTeam[]>();
  readonly teams = this._teams.asReadonly();
  private readonly _substitutes = new RequestState<FlightGolfer[]>();
  readonly substitutes = this._substitutes.asReadonly();
  private readonly _freeAgents = new RequestState<FlightFreeAgentGolfer[]>();
  readonly freeAgents = this._freeAgents.asReadonly();
  private readonly _standings = new RequestState<FlightStandings>();
  readonly standings = this._standings.asReadonly();
  private readonly _statistics = new RequestState<FlightStatistics>();
  readonly statistics = this._statistics.asReadonly();
  private readonly _matches = new RequestState<MatchSummary[]>();
  readonly matches = this._matches.asReadonly();

  getList(year?: number): void {
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}&`;
    }
    this._list.load(() =>
      this.http
        .get<FlightInfo[]>(environment.apiUrl + 'flights/' + queryParams)
        .pipe(map((result) => result.map(withDates))),
    );
  }

  getData(id: number, options: LoadOptions = {}): void {
    this._data.load(
      () => this.http.get<FlightData>(environment.apiUrl + `flights/${id}`).pipe(map(withDates)),
      options,
    );
  }

  createFlight(flight: FlightCreate): Observable<FlightInfo> {
    return this.http.post<FlightInfo>(environment.apiUrl + `flights/`, flight);
  }

  updateFlight(flight: FlightCreate): Observable<FlightInfo> {
    return this.http.put<FlightInfo>(environment.apiUrl + `flights/${flight.id}`, flight);
  }

  getInfo(id: number): void {
    this._info.load(() => this.http.get<FlightInfo>(environment.apiUrl + `flights/info/${id}`));
  }

  getDivisions(id: number): void {
    this._divisions.load(() =>
      this.http.get<FlightDivision[]>(environment.apiUrl + `flights/divisions/${id}`),
    );
  }

  getTeams(id: number, options: LoadOptions = {}): void {
    this._teams.load(
      () => this.http.get<FlightTeam[]>(environment.apiUrl + `flights/teams/${id}`),
      options,
    );
  }

  /** Replaces a playoff flight's seeds; a team left out gets none. Returns the flight's teams. */
  setSeeds(id: number, seeds: FlightSeed[]): Observable<FlightTeam[]> {
    return this.http.put<FlightTeam[]>(environment.apiUrl + `flights/seeds/${id}`, seeds);
  }

  getSubstitutes(id: number, options: LoadOptions = {}): void {
    this._substitutes.load(
      () => this.http.get<FlightGolfer[]>(environment.apiUrl + `flights/substitutes/${id}`),
      options,
    );
  }

  getFreeAgents(id: number, options: LoadOptions = {}): void {
    this._freeAgents.load(
      () =>
        this.http.get<FlightFreeAgentGolfer[]>(environment.apiUrl + `flights/free-agents/${id}`),
      options,
    );
  }

  getStandings(id: number): void {
    this._standings.load(() =>
      this.http.get<FlightStandings>(environment.apiUrl + `flights/standings/${id}`),
    );
  }

  getStatistics(id: number): void {
    this._statistics.load(() =>
      this.http.get<FlightStatistics>(environment.apiUrl + `flights/statistics/${id}`),
    );
  }

  getMatches(id: number): void {
    this._matches.load(() =>
      this.http.get<MatchSummary[]>(environment.apiUrl + `flights/matches/${id}`),
    );
  }
}

/** The API sends dates as strings; the pages expect Date objects. */
function withDates<
  T extends Pick<FlightInfo, 'start_date' | 'signup_start_date' | 'signup_stop_date'>,
>(flight: T): T {
  return {
    ...flight,
    start_date: new Date(flight.start_date),
    signup_start_date: new Date(flight.signup_start_date),
    signup_stop_date: new Date(flight.signup_stop_date),
  };
}
