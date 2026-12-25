import { HttpTestingController } from '@angular/common/http/testing';

import { OfficersService } from './officers.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { Officer } from '../shared/officer.model';

describe('OfficersService', () => {
  let service: OfficersService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(OfficersService)));
  afterEach(() => http.verify());

  it('getOfficersList: GET officers/?year=, tracking loading and holding the list', () => {
    expect(service.officers.value()).toBeUndefined();
    expect(service.officers.loading()).toBe(false);

    service.getOfficersList(2026);
    expect(service.officers.loading()).toBe(true);
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }]);

    expect(service.officers.value()).toEqual([{ id: 1 }]);
    expect(service.officers.loading()).toBe(false);
  });

  it('getOfficersList: no year parameter when none is given', () => {
    service.getOfficersList();
    http.expectOne(api('officers/')).flush([]);
  });

  it('getOfficersList: flags an error when the request fails', () => {
    service.getOfficersList(2025);
    http.expectOne(api('officers/?year=2025')).flush(null, { status: 500, statusText: 'Error' });
    expect(service.officers.loading()).toBe(false);
    expect(service.officers.error()).toBe(true);
  });

  it('ensureOfficersList: asks once per year, and again after a failure', () => {
    service.ensureOfficersList(2026);
    service.ensureOfficersList(2026);
    http.expectOne(api('officers/?year=2026')).flush(null, { status: 500, statusText: 'Error' });

    service.ensureOfficersList(2026);
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }]);
    service.ensureOfficersList(2026);

    service.ensureOfficersList(2025);
    http.expectOne(api('officers/?year=2025')).flush([]);
  });

  it('createOfficer: POST, then refresh that year’s list in place', () => {
    service.getOfficersList(2026);
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }]);

    const officer = { year: 2026, name: 'Pat' } as Officer;
    service.createOfficer(officer).subscribe();
    const post = http.expectOne(api('officers/'));
    expect(post.request.method).toBe('POST');
    post.flush({ ...officer, id: 9 });
    expect(service.officers.value()).toEqual([{ id: 1 }]); // still showing while it refreshes
    http.expectOne(api('officers/?year=2026')).flush([{ id: 1 }, { id: 9 }]);
    expect(service.officers.value()).toHaveLength(2);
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
