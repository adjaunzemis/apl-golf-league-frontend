import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { TournamentInput } from '../shared/match.model';
import { RoundData, RoundSummary } from '../shared/round.model';

import {
  TournamentCreate,
  TournamentData,
  TournamentDivision,
  TournamentFreeAgentGolfer,
  TournamentInfo,
  TournamentPreview,
  TournamentStandings,
  TournamentStatistics,
  TournamentTeam,
  TournamentTeamRound,
  TournamentTeamScorecard,
} from '../shared/tournament.model';
import { environment } from './../../environments/environment';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class TournamentsService {
  private http = inject(HttpClient);

  private readonly _list = new RequestState<TournamentInfo[]>();
  /** The season's tournaments, from `getList()`. One list is shared by every page that asks. */
  readonly list = this._list.asReadonly();

  private readonly _tournament = new RequestState<TournamentData>();
  /** Full data (teams, rounds, divisions) for the tournament from `getTournament()`. */
  readonly tournament = this._tournament.asReadonly();

  // The tournament page and sign-up: one tournament's sections, each loaded on its own.
  private readonly _info = new RequestState<TournamentInfo>();
  readonly info = this._info.asReadonly();
  private readonly _divisions = new RequestState<TournamentDivision[]>();
  readonly divisions = this._divisions.asReadonly();
  private readonly _teams = new RequestState<TournamentTeam[]>();
  readonly teams = this._teams.asReadonly();
  private readonly _freeAgents = new RequestState<TournamentFreeAgentGolfer[]>();
  readonly freeAgents = this._freeAgents.asReadonly();
  private readonly _standings = new RequestState<TournamentStandings>();
  readonly standings = this._standings.asReadonly();
  private readonly _statistics = new RequestState<TournamentStatistics>();
  readonly statistics = this._statistics.asReadonly();
  private readonly _teamRounds = new RequestState<RoundData[]>();
  /** Every team's rounds in the tournament, from `getRoundsForTeam()`. */
  readonly teamRounds = this._teamRounds.asReadonly();

  // Score entry and team scorecards (#361): the server computes handicaps and team scores.
  private readonly _teamScorecard = new RequestState<TournamentTeamScorecard>();
  /** A team's blank scorecard, from `getTeamScorecard()`. */
  readonly teamScorecard = this._teamScorecard.asReadonly();
  private readonly _preview = new RequestState<TournamentPreview>();
  /** The latest `previewRounds()` result: handicaps, strokes and team scores, not saved. */
  readonly preview = this._preview.asReadonly();
  private readonly _teamTrackRounds = new RequestState<TournamentTeamRound[]>();
  /** A team's score on each hole of each track, from its posted rounds (`getTeamTrackRounds()`). */
  readonly teamTrackRounds = this._teamTrackRounds.asReadonly();

  getList(year?: number): void {
    let queryParams = ``;
    if (year) {
      queryParams = `?year=${year}&`;
    }
    this._list.load(() =>
      this.http
        .get<TournamentInfo[]>(environment.apiUrl + 'tournaments/' + queryParams)
        .pipe(map((result) => result.map(withDates))),
    );
  }

  /** Loads a tournament's full data. Pass `keepValue` to refresh it without going back to loading. */
  getTournament(id: number, options: { keepValue?: boolean } = {}): void {
    this._tournament.load(
      () =>
        this.http
          .get<TournamentData>(environment.apiUrl + `tournaments/${id}`)
          .pipe(map(withDates)),
      options,
    );
  }

  createTournament(tournament: TournamentCreate): Observable<TournamentInfo> {
    return this.http.post<TournamentInfo>(environment.apiUrl + `tournaments`, tournament);
  }

  updateTournament(tournament: TournamentCreate): Observable<TournamentInfo> {
    return this.http.put<TournamentInfo>(
      environment.apiUrl + `tournaments/${tournament.id}`,
      tournament,
    );
  }

  postRounds(tournamentInput: TournamentInput): Observable<RoundSummary[]> {
    return this.http.post<RoundSummary[]>(
      environment.apiUrl + `tournaments/rounds`,
      tournamentInput,
    );
  }

  getInfo(id: number): void {
    this._info.load(() =>
      this.http.get<TournamentInfo>(environment.apiUrl + `tournaments/info/${id}`),
    );
  }

  getDivisions(id: number): void {
    this._divisions.load(() =>
      this.http.get<TournamentDivision[]>(environment.apiUrl + `tournaments/divisions/${id}`),
    );
  }

  /** Loads the tournament's teams. Pass `keepValue` to refresh them without going back to loading. */
  getTeams(id: number, options: { keepValue?: boolean } = {}): void {
    this._teams.load(
      () => this.http.get<TournamentTeam[]>(environment.apiUrl + `tournaments/teams/${id}`),
      options,
    );
  }

  getFreeAgents(id: number, options: { keepValue?: boolean } = {}): void {
    this._freeAgents.load(
      () =>
        this.http.get<TournamentFreeAgentGolfer[]>(
          environment.apiUrl + `tournaments/free-agents/${id}`,
        ),
      options,
    );
  }

  getStandings(id: number): void {
    this._standings.load(() =>
      this.http.get<TournamentStandings>(environment.apiUrl + `tournaments/standings/${id}`),
    );
  }

  getStatistics(id: number): void {
    this._statistics.load(() =>
      this.http.get<TournamentStatistics>(environment.apiUrl + `tournaments/statistics/${id}`),
    );
  }

  getTeamScorecard(tournamentId: number, teamId: number): void {
    this._teamScorecard.load(() =>
      this.http.get<TournamentTeamScorecard>(
        environment.apiUrl + `tournaments/${tournamentId}/teams/${teamId}/scorecard`,
      ),
    );
  }

  /** Previews rounds; a newer call cancels an older one still running. */
  previewRounds(tournamentId: number, input: TournamentInput): void {
    this._preview.load(
      () =>
        this.http.post<TournamentPreview>(
          environment.apiUrl + `tournaments/${tournamentId}/rounds/preview`,
          input,
        ),
      { keepValue: true },
    );
  }

  /** Forgets the last preview, e.g. when another team is picked. */
  clearPreview(): void {
    this._preview.reset();
  }

  getTeamTrackRounds(tournamentId: number, teamId: number): void {
    this._teamTrackRounds.load(() =>
      this.http.get<TournamentTeamRound[]>(
        environment.apiUrl + `tournaments/${tournamentId}/teams/${teamId}/team-rounds`,
      ),
    );
  }

  getRoundsForTeam(id: number): void {
    this._teamRounds.load(() =>
      this.http.get<RoundData[]>(environment.apiUrl + `tournaments/team-rounds/${id}`),
    );
  }
}

/** The API sends dates as strings; the pages expect Date objects. */
function withDates<
  T extends Pick<TournamentInfo, 'date' | 'signup_start_date' | 'signup_stop_date'>,
>(tournament: T): T {
  return {
    ...tournament,
    date: tournament.date && new Date(tournament.date),
    signup_start_date: tournament.signup_start_date && new Date(tournament.signup_start_date),
    signup_stop_date: tournament.signup_stop_date && new Date(tournament.signup_stop_date),
  };
}
