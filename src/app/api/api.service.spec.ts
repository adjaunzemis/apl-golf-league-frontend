import { HttpTestingController } from '@angular/common/http/testing';

import { APIService } from './api.service';
import { api, setupServiceTest } from '../testing/service-testing';

describe('APIService', () => {
  let service: APIService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(APIService)));
  afterEach(() => http.verify());

  it('getInfo: GET the API root and expose it via info()', () => {
    expect(service.info()).toBeNull();
    service.getInfo();
    const req = http.expectOne(api(''));
    expect(req.request.method).toBe('GET');
    req.flush({ title: 'APL Golf API', version: '1.2.3' });
    expect(service.info()).toEqual({ title: 'APL Golf API', version: '1.2.3' });
  });
});
