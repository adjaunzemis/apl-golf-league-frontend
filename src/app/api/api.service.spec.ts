import { HttpTestingController } from '@angular/common/http/testing';

import { APIService } from './api.service';
import { expectLoadEmits, setupServiceTest } from '../testing/service-testing';

describe('APIService', () => {
  let service: APIService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(APIService)));
  afterEach(() => http.verify());

  it('getInfo: GET the API root and emit its info', () =>
    expectLoadEmits(
      service,
      http,
      {
        name: 'getInfo',
        load: (s) => s.getInfo(),
        listener: (s) => s.getInfoUpdateListener(),
        url: '',
      },
      { title: 'APL Golf API', version: '1.2.3' },
    ));
});
