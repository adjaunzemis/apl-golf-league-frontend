import { HttpTestingController } from '@angular/common/http/testing';

import { SeasonsService } from './seasons.service';
import { api, collect, setupServiceTest } from '../testing/service-testing';

describe('SeasonsService', () => {
  let service: SeasonsService;
  let http: HttpTestingController;
  const seasons = [
    { year: 2025, is_active: false },
    { year: 2026, is_active: true },
  ];

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    ({ service, http } = setupServiceTest(SeasonsService));
  });
  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('getSeasons: fetches once, then serves from cache', () => {
    const first = collect(service.getSeasons());
    http.expectOne(api('seasons/')).flush(seasons);
    const second = collect(service.getSeasons());
    expect(first).toEqual([seasons]);
    expect(second).toEqual([seasons]);
  });

  it('createSeason: POST and invalidate the cached list', () => {
    service.getSeasons().subscribe();
    http.expectOne(api('seasons/')).flush(seasons);

    service.createSeason(2027).subscribe();
    const post = http.expectOne(api('seasons/'));
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ year: 2027 });
    post.flush({ year: 2027 });

    service.getSeasons().subscribe();
    http.expectOne(api('seasons/')).flush(seasons);
  });

  describe('getActiveSeason', () => {
    it('fetches seasons/active/ when nothing is cached, then caches it', () => {
      const first = collect(service.getActiveSeason());
      http.expectOne(api('seasons/active/')).flush({ year: 2026 });
      const second = collect(service.getActiveSeason());
      expect(first).toEqual([{ year: 2026 }]);
      expect(second).toEqual([{ year: 2026 }]);
    });

    it('uses the cached season list when it has an active season', () => {
      service.getSeasons().subscribe();
      http.expectOne(api('seasons/')).flush(seasons);
      expect(collect(service.getActiveSeason())).toEqual([seasons[1]]);
    });
  });

  it('setActiveSeason: PATCH seasons/active/:year and use the result as the active season', () => {
    service.setActiveSeason(2025).subscribe();
    const patch = http.expectOne(api('seasons/active/2025'));
    expect(patch.request.method).toBe('PATCH');
    patch.flush({ year: 2025, is_active: true });
    expect(collect(service.getActiveSeason())).toEqual([{ year: 2025, is_active: true }]);
  });

  describe('getSeason', () => {
    it('serves a cached season (year may arrive as a string from route params)', () => {
      service.getSeasons().subscribe();
      http.expectOne(api('seasons/')).flush(seasons);
      expect(collect(service.getSeason('2025' as unknown as number))).toEqual([seasons[0]]);
    });

    it('fetches seasons/:year when not cached', () => {
      service.getSeason(2020).subscribe();
      http.expectOne(api('seasons/2020')).flush({ year: 2020 });
    });
  });
});
