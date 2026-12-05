import { HttpTestingController } from '@angular/common/http/testing';

import { SeasonsService } from './seasons.service';
import { api, setupServiceTest } from '../testing/service-testing';

describe('SeasonsService', () => {
  let service: SeasonsService;
  let http: HttpTestingController;
  const seasons = [
    { year: 2025, is_active: false },
    { year: 2026, is_active: true },
  ];

  beforeEach(() => ({ service, http } = setupServiceTest(SeasonsService)));
  afterEach(() => http.verify());

  describe('getSeasons', () => {
    it('GET seasons/, tracking loading and holding the list', () => {
      expect(service.seasons.value()).toBeUndefined();
      service.getSeasons();
      expect(service.seasons.loading()).toBe(true);
      http.expectOne(api('seasons/')).flush(seasons);
      expect(service.seasons.value()).toEqual(seasons);
      expect(service.seasons.loading()).toBe(false);
    });

    it('fetches once: later calls do nothing while the list is loading or loaded', () => {
      service.getSeasons();
      service.getSeasons();
      http.expectOne(api('seasons/')).flush(seasons);
      service.getSeasons();
      http.expectNone(api('seasons/'));
    });

    it('flags an error, and the next call tries again', () => {
      service.getSeasons();
      http.expectOne(api('seasons/')).flush(null, { status: 500, statusText: 'Error' });
      expect(service.seasons.error()).toBe(true);

      service.getSeasons();
      http.expectOne(api('seasons/')).flush(seasons);
      expect(service.seasons.error()).toBe(false);
      expect(service.seasons.value()).toEqual(seasons);
    });
  });

  it('activeSeason: undefined until the list loads, then the active season from it', () => {
    expect(service.activeSeason()).toBeUndefined();
    service.getSeasons();
    http.expectOne(api('seasons/')).flush(seasons);
    expect(service.activeSeason()).toEqual(seasons[1]);
  });

  it('createSeason: POST, then refresh the list in place', () => {
    service.getSeasons();
    http.expectOne(api('seasons/')).flush(seasons);

    service.createSeason(2027).subscribe();
    const post = http.expectOne(api('seasons/'));
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ year: 2027 });
    post.flush({ year: 2027 });

    expect(service.seasons.value()).toEqual(seasons); // still showing while it refreshes
    const withNew = [...seasons, { year: 2027, is_active: false }];
    http.expectOne(api('seasons/')).flush(withNew);
    expect(service.seasons.value()).toEqual(withNew);
  });

  it('setActiveSeason: PATCH seasons/active/:year, then refresh so activeSeason follows', () => {
    service.getSeasons();
    http.expectOne(api('seasons/')).flush(seasons);

    service.setActiveSeason(2025).subscribe();
    const patch = http.expectOne(api('seasons/active/2025'));
    expect(patch.request.method).toBe('PATCH');
    patch.flush({ year: 2025, is_active: true });

    http.expectOne(api('seasons/')).flush([
      { year: 2025, is_active: true },
      { year: 2026, is_active: false },
    ]);
    expect(service.activeSeason()?.year).toBe(2025);
  });
});
