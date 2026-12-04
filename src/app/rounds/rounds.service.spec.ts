import { HttpTestingController } from '@angular/common/http/testing';

import { RoundsService } from './rounds.service';
import { api, setupServiceTest } from '../testing/service-testing';

describe('RoundsService', () => {
  let service: RoundsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(RoundsService)));
  afterEach(() => http.verify());

  it('getRounds: filters by golfer and year and holds the rounds', () => {
    service.getRounds(4, 2026);
    expect(service.rounds.loading()).toBe(true);
    http.expectOne(api('rounds/?golfer_id=4&year=2026&')).flush([{ round_id: 1 }]);
    expect(service.rounds.value()).toEqual([{ round_id: 1 }]);
  });

  it('getRounds: no filters when none are given', () => {
    service.getRounds();
    http.expectOne(api('rounds/?')).flush([]);
  });

  it('getRounds: flags an error when the request fails', () => {
    service.getRounds(4, 2026);
    http
      .expectOne(api('rounds/?golfer_id=4&year=2026&'))
      .flush('down', { status: 500, statusText: 'Error' });
    expect(service.rounds.error()).toBe(true);
  });

  it('resetRounds: clears the rounds', () => {
    service.getRounds(4);
    http.expectOne(api('rounds/?golfer_id=4&')).flush([{ round_id: 1 }]);
    service.resetRounds();
    expect(service.rounds.value()).toBeUndefined();
  });
});
