import { HttpTestingController } from '@angular/common/http/testing';

import { RoundsService } from './rounds.service';
import { api, collect, setupServiceTest } from '../testing/service-testing';

describe('RoundsService', () => {
  let service: RoundsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(RoundsService)));
  afterEach(() => http.verify());

  it('getRounds: filters by golfer and year and emits the rounds', () => {
    const emitted = collect(service.getRoundUpdateListener());
    service.getRounds(4, 2026);
    http.expectOne(api('rounds/?golfer_id=4&year=2026&')).flush([{ round_id: 1 }]);
    expect(emitted).toEqual([[{ round_id: 1 }]]);
  });

  it('getRounds: no filters when none are given', () => {
    service.getRounds();
    http.expectOne(api('rounds/?')).flush([]);
  });
});
