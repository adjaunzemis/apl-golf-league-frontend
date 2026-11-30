import { HttpTestingController } from '@angular/common/http/testing';

import { OfficersService } from './officers.service';
import { api, collect, setupServiceTest } from '../testing/service-testing';
import { Officer } from '../shared/officer.model';

describe('OfficersService', () => {
  let service: OfficersService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(OfficersService)));
  afterEach(() => http.verify());

  it('getOfficersList: GET officers/?year=, tracking loading and exposing the list', () => {
    expect(service.officers()).toEqual([]);
    expect(service.loading()).toBe(false);

    service.getOfficersList(2026);
    expect(service.loading()).toBe(true);
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }]);

    expect(service.officers()).toEqual([{ id: 1 }]);
    expect(service.loading()).toBe(false);
  });

  it('getOfficersList: no year parameter when none is given', () => {
    service.getOfficersList();
    http.expectOne(api('officers/')).flush([]);
  });

  it('getOfficersList: stops loading and keeps the previous list when the request fails', () => {
    service.getOfficersList(2026);
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }]);

    service.getOfficersList(2025);
    http.expectOne(api('officers/?year=2025')).flush(null, { status: 500, statusText: 'Error' });
    expect(service.loading()).toBe(false);
    expect(service.officers()).toEqual([{ id: 1 }]);
  });

  it('getOfficersListObservable: returns the request without touching officers()', () => {
    const result = collect(service.getOfficersListObservable(2026));
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }]);
    expect(result).toEqual([[{ id: 1 }]]);
    expect(service.officers()).toEqual([]);
  });

  it('createOfficer: POST, then reload that year’s list', () => {
    const officer = { year: 2026, name: 'Pat' } as Officer;
    service.createOfficer(officer).subscribe();
    const post = http.expectOne(api('officers/'));
    expect(post.request.method).toBe('POST');
    post.flush({ ...officer, id: 9 });
    http.expectOne(api('officers/?year=2026')).flush([{ id: 9 }]);
    expect(service.officers()).toEqual([{ id: 9 }]);
  });

  it('updateOfficer: PATCH, then reload the updated officer’s year', () => {
    service.updateOfficer(9, { name: 'Sam' }).subscribe();
    const patch = http.expectOne(api('officers/9'));
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ name: 'Sam' });
    patch.flush({ id: 9, year: 2025 });
    http.expectOne(api('officers/?year=2025')).flush([]);
  });
});
