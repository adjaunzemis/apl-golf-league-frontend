import { HttpTestingController } from '@angular/common/http/testing';

import { environment } from 'src/environments/environment';
import { expectLoadHolds, setupServiceTest } from '../testing/service-testing';
import { HighlightsService } from './highlights.service';

describe('HighlightsService', () => {
  let service: HighlightsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(HighlightsService)));
  afterEach(() => http.verify());

  it('lists the highlights asked for', () => {
    expectLoadHolds(service, http, {
      name: 'highlights',
      load: (s) => s.getHighlights({ flight_id: 4, include_hidden: true }),
      state: (s) => s.highlights,
      url: 'highlights/?flight_id=4&include_hidden=true',
    });
  });

  it('refreshes the last list without clearing it', () => {
    service.refresh(); // nothing asked for yet
    service.getHighlights({ golfer_id: 2 });
    http.expectOne(environment.apiUrl + 'highlights/?golfer_id=2').flush([{ id: 1 }]);
    service.refresh();
    expect(service.highlights.value()).toEqual([{ id: 1 }]);
    http.expectOne(environment.apiUrl + 'highlights/?golfer_id=2').flush([{ id: 1 }, { id: 2 }]);
    expect(service.highlights.value()?.length).toBe(2);
  });

  it('adds, changes and deletes', () => {
    service.createHighlight({ year: 2026, message: 'Nice' }).subscribe();
    const create = http.expectOne(environment.apiUrl + 'highlights/');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ year: 2026, message: 'Nice' });
    create.flush({});

    service.updateHighlight(3, { hidden: true }).subscribe();
    const update = http.expectOne(environment.apiUrl + 'highlights/3');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual({ hidden: true });
    update.flush({});

    service.deleteHighlight(3).subscribe();
    const remove = http.expectOne(environment.apiUrl + 'highlights/3');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);
  });
});
