import { HttpTestingController } from '@angular/common/http/testing';

import { GolfersService } from './golfers.service';
import { api, collect, setupServiceTest } from '../testing/service-testing';
import { GolferAffiliation } from '../shared/golfer.model';
import { QualifyingScore } from '../shared/qualifying-score.model';

describe('GolfersService', () => {
  let service: GolfersService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(GolfersService)));
  afterEach(() => http.verify());

  it('getAllGolfers: GET golfers/info and emit the list', () => {
    const emitted = collect(service.getAllGolfersUpdateListener());
    service.getAllGolfers();
    http.expectOne(api('golfers/info')).flush([{ id: 1, name: 'A' }]);
    expect(emitted).toEqual([[{ id: 1, name: 'A' }]]);
  });

  describe('getGolfer (cached per id and max date)', () => {
    it('requests the golfer once, then serves repeats from cache', () => {
      const emitted = collect(service.getGolferUpdateListener());
      service.getGolfer(4);
      http.expectOne(api('golfers/4')).flush({ id: 4 });
      service.getGolfer(4); // no second request
      expect(emitted).toEqual([{ id: 4 }, { id: 4 }]);
    });

    it('passes max_date as YYYY-MM-DD and caches it separately', () => {
      service.getGolfer(4);
      http.expectOne(api('golfers/4')).flush({ id: 4 });
      service.getGolfer(4, new Date('2026-07-01T12:00:00Z'));
      http.expectOne(api('golfers/4?max_date=2026-07-01')).flush({ id: 4 });
    });
  });

  it('getGolferTeamData: GET golfers/:id/teams?year= and cache per id+year', () => {
    const emitted = collect(service.getGolferTeamDataUpdateListener());
    service.getGolferTeamData(4, 2026);
    http.expectOne(api('golfers/4/teams?year=2026')).flush([{ team_id: 1 }]);
    service.getGolferTeamData(4, 2026);
    service.getGolferTeamData(4, 2025);
    http.expectOne(api('golfers/4/teams?year=2025')).flush([]);
    expect(emitted).toEqual([[{ team_id: 1 }], [{ team_id: 1 }], []]);
  });

  it('getGolferHandicapScoringRecord: GET handicaps/scoring-record-rounds and cache', () => {
    const emitted = collect(service.getGolferHandicapScoringRecordUpdateListener());
    service.getGolferHandicapScoringRecord(4, 2026);
    http.expectOne(api('handicaps/scoring-record-rounds/4?year=2026')).flush([{ round_id: 1 }]);
    service.getGolferHandicapScoringRecord(4, 2026);
    expect(emitted).toEqual([[{ round_id: 1 }], [{ round_id: 1 }]]);
  });

  describe('getGolferStatistics', () => {
    it('adds ?year= only when a year is given, and caches each separately', () => {
      const emitted = collect(service.getGolferStatisticsUpdateListener());
      service.getGolferStatistics(4);
      http.expectOne(api('golfers/4/statistics')).flush({ rounds: 1 });
      service.getGolferStatistics(4, 2026);
      http.expectOne(api('golfers/4/statistics?year=2026')).flush({ rounds: 2 });
      service.getGolferStatistics(4, 2026);
      expect(emitted).toEqual([{ rounds: 1 }, { rounds: 2 }, { rounds: 2 }]);
    });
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

  it('postQualifyingScore: POST with legacy handicapping flag', () => {
    const score = { golfer_id: 4 } as unknown as QualifyingScore;
    service.postQualifyingScore(score).subscribe();
    const req = http.expectOne(api('handicaps/qualifying-score/?use_legacy_handicapping=True'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(score);
    req.flush({});
  });
});
