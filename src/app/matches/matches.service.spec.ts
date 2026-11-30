import { HttpTestingController } from '@angular/common/http/testing';

import { MatchesService } from './matches.service';
import { api, collect, expectLoadEmits, setupServiceTest } from '../testing/service-testing';
import { MatchInput } from '../shared/match.model';

describe('MatchesService', () => {
  let service: MatchesService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(MatchesService)));
  afterEach(() => http.verify());

  describe('getMatches', () => {
    it('pages with offset/limit and maps num_matches → numMatches', () => {
      const emitted = collect(service.getMatchesUpdateListener());
      service.getMatches(20, 10);
      http
        .expectOne(api('matches/?offset=20&limit=10'))
        .flush({ num_matches: 31, matches: [{ match_id: 1 }] });
      expect(emitted).toEqual([{ numMatches: 31, matches: [{ match_id: 1 }] }]);
    });

    it('filters by team when a team id is given', () => {
      service.getMatches(0, 10, 6);
      http
        .expectOne(api('matches/?team_id=6&offset=0&limit=10'))
        .flush({ num_matches: 0, matches: [] });
    });
  });

  it('getMatch: GET matches/:id and emit the match', () =>
    expectLoadEmits(
      service,
      http,
      {
        name: 'getMatch',
        load: (s) => s.getMatch(2),
        listener: (s) => s.getMatchUpdateListener(),
        url: 'matches/2',
      },
      { match_id: 2 },
    ));

  it('postMatchRounds: POST matches/rounds with the input', () => {
    const input = { match_id: 2 } as unknown as MatchInput;
    service.postMatchRounds(input).subscribe();
    const req = http.expectOne(api('matches/rounds'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(input);
    req.flush({});
  });
});
