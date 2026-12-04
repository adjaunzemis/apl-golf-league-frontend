import { HttpTestingController } from '@angular/common/http/testing';

import { MatchesService } from './matches.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { MatchInput } from '../shared/match.model';

describe('MatchesService', () => {
  let service: MatchesService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(MatchesService)));
  afterEach(() => http.verify());

  it('getMatch: GET matches/:id and hold the match', () => {
    service.getMatch(2);
    expect(service.match.loading()).toBe(true);
    http.expectOne(api('matches/2')).flush({ match_id: 2 });
    expect(service.match.value()).toEqual({ match_id: 2 });
  });

  it('getMatch: flags an error when the request fails', () => {
    service.getMatch(2);
    http.expectOne(api('matches/2')).flush('down', { status: 500, statusText: 'Error' });
    expect(service.match.error()).toBe(true);
  });

  it('postMatchRounds: POST matches/rounds with the input', () => {
    const input = { match_id: 2 } as unknown as MatchInput;
    service.postMatchRounds(input).subscribe();
    const req = http.expectOne(api('matches/rounds'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(input);
    req.flush({});
  });
});
