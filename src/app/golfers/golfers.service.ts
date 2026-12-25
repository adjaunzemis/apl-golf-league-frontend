import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of, tap } from 'rxjs';

import {
  Golfer,
  GolferAffiliation,
  GolferData,
  GolferStatistics,
  TeamGolferData,
} from '../shared/golfer.model';
import {
  OfficialHandicapIndexInput,
  QualifyingRoundInput,
  QualifyingRoundPreview,
  QualifyingScore,
} from '../shared/qualifying-score.model';
import { environment } from './../../environments/environment';
import { ScoringRecordRound } from '../shared/handicap.model';
import { RequestState } from '../shared/request-state';

@Injectable({
  providedIn: 'root',
})
export class GolfersService {
  private http = inject(HttpClient);

  private readonly _allGolfers = new RequestState<Golfer[]>();
  /** Every golfer, from `getAllGolfers()`. */
  readonly allGolfers = this._allGolfers.asReadonly();

  // The golfer page: the golfer most recently requested, and their data for the selected year.
  private readonly _golfer = new RequestState<GolferData>();
  readonly golfer = this._golfer.asReadonly();
  private readonly _golferTeams = new RequestState<TeamGolferData[]>();
  readonly golferTeams = this._golferTeams.asReadonly();
  private readonly _golferScoringRecord = new RequestState<ScoringRecordRound[]>();
  readonly golferScoringRecord = this._golferScoringRecord.asReadonly();
  private readonly _golferStatistics = new RequestState<GolferStatistics>();
  readonly golferStatistics = this._golferStatistics.asReadonly();

  // Caching
  private golferDataCache = new Map<string, GolferData>();
  private golferTeamDataCache = new Map<string, TeamGolferData[]>();
  private golferHandicapScoringRecordCache = new Map<string, ScoringRecordRound[]>();
  private golferStatisticsCache = new Map<string, GolferStatistics>();

  /**
   * Loads every golfer, each saying whether they're active in `year` (the active season by
   * default). Always asks the server, keeping the current list on screen meanwhile.
   */
  getAllGolfers(year?: number): void {
    const query = year ? `?year=${year}` : '';
    this._allGolfers.load(
      () => this.http.get<Golfer[]>(environment.apiUrl + 'golfers/info' + query),
      { keepValue: true },
    );
  }

  getGolfer(id: number, max_date?: Date): void {
    const dateStr = max_date ? max_date.toISOString().split('T')[0] : 'no-date';
    let params = `${id}`;
    if (max_date) {
      params += `?max_date=${dateStr}`;
    }
    this._golfer.load(() =>
      cached(
        this.golferDataCache,
        `${id}-${dateStr}`,
        this.http.get<GolferData>(environment.apiUrl + `golfers/` + params),
      ),
    );
  }

  /** Clears the golfer page's data, so a newly opened golfer page never shows the previous golfer. */
  resetGolferDetails(): void {
    this._golfer.reset();
    this._golferTeams.reset();
    this._golferScoringRecord.reset();
    this._golferStatistics.reset();
  }

  createGolfer(
    name: string,
    affiliation: GolferAffiliation,
    email: string,
    phone?: string,
  ): Observable<Golfer> {
    return this.http
      .post<Golfer>(environment.apiUrl + `golfers/`, {
        name: name,
        affiliation: affiliation,
        email: email,
        phone: phone,
      })
      .pipe(
        tap(() => {
          this.clearCache();
        }),
      );
  }

  private clearCache(): void {
    this.golferDataCache.clear();
    this.golferTeamDataCache.clear();
    this.golferHandicapScoringRecordCache.clear();
    this.golferStatisticsCache.clear();
  }

  getGolferTeamData(id: number, year: number): void {
    this._golferTeams.load(() =>
      cached(
        this.golferTeamDataCache,
        `${id}-${year}`,
        this.http.get<TeamGolferData[]>(environment.apiUrl + `golfers/${id}/teams?year=${year}`),
      ),
    );
  }

  /** Scores a qualifying round as posting it would, without saving it. */
  previewQualifyingRound(round: QualifyingRoundInput): Observable<QualifyingRoundPreview> {
    return this.http.post<QualifyingRoundPreview>(
      environment.apiUrl + 'handicaps/qualifying-score/preview',
      round,
    );
  }

  /** Saves a qualifying round; the server computes its differential. */
  postQualifyingRound(round: QualifyingRoundInput): Observable<QualifyingScore> {
    return this.http.post<QualifyingScore>(
      environment.apiUrl + 'handicaps/qualifying-score/round',
      round,
    );
  }

  /** Saves an official handicap index as two qualifying scores, in one request. */
  postOfficialHandicapIndex(index: OfficialHandicapIndexInput): Observable<QualifyingScore[]> {
    return this.http.post<QualifyingScore[]>(
      environment.apiUrl + 'handicaps/qualifying-score/official-index',
      index,
    );
  }

  getGolferHandicapScoringRecord(golferId: number, year: number): void {
    this._golferScoringRecord.load(() =>
      cached(
        this.golferHandicapScoringRecordCache,
        `${golferId}-${year}`,
        this.http.get<ScoringRecordRound[]>(
          environment.apiUrl + `handicaps/scoring-record-rounds/${golferId}?year=${year}`,
        ),
      ),
    );
  }

  getGolferStatistics(golferId: number, year?: number): void {
    let queryUrl = environment.apiUrl + `golfers/${golferId}/statistics`;
    if (year !== undefined) {
      queryUrl += `?year=${year}`;
    }
    this._golferStatistics.load(() =>
      cached(
        this.golferStatisticsCache,
        `${golferId}-${year || 'no-year'}`,
        this.http.get<GolferStatistics>(queryUrl),
      ),
    );
  }
}

/** Serves `key` from `cache` if present; otherwise runs `request` and caches its result. */
function cached<T>(cache: Map<string, T>, key: string, request: Observable<T>): Observable<T> {
  const hit = cache.get(key);
  return hit !== undefined ? of(hit) : request.pipe(tap((result) => cache.set(key, result)));
}
