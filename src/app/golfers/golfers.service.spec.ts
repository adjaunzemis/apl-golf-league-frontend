import { Observable } from 'rxjs';
import { HttpTestingController } from '@angular/common/http/testing';

import { GolfersService } from './golfers.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { GolferAffiliation } from '../shared/golfer.model';

describe('GolfersService', () => {
  let service: GolfersService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(GolfersService)));
  afterEach(() => http.verify());

  describe('getAllGolfers', () => {
    it('GETs golfers/info and holds the list', () => {
      service.getAllGolfers();
      expect(service.allGolfers.loading()).toBe(true);
      http.expectOne(api('golfers/info')).flush([{ id: 1, name: 'A' }]);
      expect(service.allGolfers.value()).toEqual([{ id: 1, name: 'A' }]);
      expect(service.allGolfers.loading()).toBe(false);
    });

    it("asks for a season's active status", () => {
      service.getAllGolfers(2024);
      http.expectOne(api('golfers/info?year=2024')).flush([]);
      expect(service.allGolfers.value()).toEqual([]);
    });

    it('keeps the current list while refreshing', () => {
      service.getAllGolfers();
      http.expectOne(api('golfers/info')).flush([{ id: 1 }]);
      service.getAllGolfers();
      expect(service.allGolfers.value()).toEqual([{ id: 1 }]);
      http.expectOne(api('golfers/info')).flush([{ id: 1 }, { id: 2 }]);
      expect(service.allGolfers.value()).toHaveLength(2);
    });

    it('flags an error when the request fails, and retries on request', () => {
      service.getAllGolfers();
      http.expectOne(api('golfers/info')).flush('down', { status: 500, statusText: 'Error' });
      expect(service.allGolfers.error()).toBe(true);

      service.allGolfers.retry();
      http.expectOne(api('golfers/info')).flush([]);
      expect(service.allGolfers.error()).toBe(false);
      expect(service.allGolfers.value()).toEqual([]);
    });
  });

  describe('getGolfer (cached per id and max date)', () => {
    it('requests the golfer once, then serves repeats from cache', () => {
      service.getGolfer(4);
      http.expectOne(api('golfers/4')).flush({ id: 4 });
      service.getGolfer(4); // no second request
      expect(service.golfer.value()).toEqual({ id: 4 });
    });

    it('passes max_date as YYYY-MM-DD and caches it separately', () => {
      service.getGolfer(4);
      http.expectOne(api('golfers/4')).flush({ id: 4 });
      service.getGolfer(4, new Date('2026-07-01T12:00:00Z'));
      expect(service.golfer.value()).toBeUndefined(); // a different golfer/date: back to loading
      http.expectOne(api('golfers/4?max_date=2026-07-01')).flush({ id: 4, handicap: 1 });
      expect(service.golfer.value()).toEqual({ id: 4, handicap: 1 });
    });
  });

  it('getGolferTeamData: GET golfers/:id/teams?year= and cache per id+year', () => {
    service.getGolferTeamData(4, 2026);
    http.expectOne(api('golfers/4/teams?year=2026')).flush([{ team_id: 1 }]);
    service.getGolferTeamData(4, 2025);
    http.expectOne(api('golfers/4/teams?year=2025')).flush([]);
    expect(service.golferTeams.value()).toEqual([]);
    service.getGolferTeamData(4, 2026); // cached
    expect(service.golferTeams.value()).toEqual([{ team_id: 1 }]);
  });

  it('ignores a slow response for a season the user has already left', () => {
    service.getGolferTeamData(4, 2025);
    const slow = http.expectOne(api('golfers/4/teams?year=2025'));
    service.getGolferTeamData(4, 2026);
    http.expectOne(api('golfers/4/teams?year=2026')).flush([{ team_id: 26 }]);
    expect(slow.cancelled).toBe(true);
    expect(service.golferTeams.value()).toEqual([{ team_id: 26 }]);
  });

  it('getGolferHandicapScoringRecord: GET handicaps/scoring-record-rounds and cache', () => {
    service.getGolferHandicapScoringRecord(4, 2026);
    http.expectOne(api('handicaps/scoring-record-rounds/4?year=2026')).flush([{ round_id: 1 }]);
    service.getGolferHandicapScoringRecord(4, 2026);
    expect(service.golferScoringRecord.value()).toEqual([{ round_id: 1 }]);
  });

  it('getGolferStatistics: adds ?year= only when a year is given, and caches each separately', () => {
    service.getGolferStatistics(4);
    http.expectOne(api('golfers/4/statistics')).flush({ rounds: 1 });
    service.getGolferStatistics(4, 2026);
    http.expectOne(api('golfers/4/statistics?year=2026')).flush({ rounds: 2 });
    service.getGolferStatistics(4);
    expect(service.golferStatistics.value()).toEqual({ rounds: 1 });
  });

  it('resetGolferDetails: clears the golfer page data', () => {
    service.getGolfer(4);
    http.expectOne(api('golfers/4')).flush({ id: 4 });
    service.getGolferStatistics(4);
    http.expectOne(api('golfers/4/statistics')).flush({ rounds: 1 });

    service.resetGolferDetails();
    expect(service.golfer.value()).toBeUndefined();
    expect(service.golferStatistics.value()).toBeUndefined();
  });

  it('createGolfer: POST golfers/ and clear the caches', () => {
    service.getGolfer(4);
    http.expectOne(api('golfers/4')).flush({ id: 4 });

    service
      .createGolfer('New', GolferAffiliation.APL_EMPLOYEE, 'new@example.com', '555')
      .subscribe();
    const req = http.expectOne(api('golfers/'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      name: 'New',
      affiliation: 'APL Employee',
      email: 'new@example.com',
      phone: '555',
    });
    req.flush({ id: 5 });

    // Cache was cleared, so the golfer is fetched again.
    service.getGolfer(4);
    http.expectOne(api('golfers/4')).flush({ id: 4 });
  });

  it.each([
    ['previewQualifyingRound', 'handicaps/qualifying-score/preview'],
    ['postQualifyingRound', 'handicaps/qualifying-score/round'],
    ['postOfficialHandicapIndex', 'handicaps/qualifying-score/official-index'],
  ] as const)('%s: POST %s', (method, url) => {
    const body = { golfer_id: 4 } as never;
    (service[method](body) as Observable<unknown>).subscribe();
    const req = http.expectOne(api(url));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(body);
    req.flush({});
  });
});
