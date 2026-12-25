import { HttpTestingController } from '@angular/common/http/testing';

import { MatchesService } from './matches.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { MatchInput, MatchPreviewInput } from '../shared/match.model';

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

  it('previewRounds: POST matches/preview and hold the preview', () => {
    const input = { home_team_id: 1, away_team_id: 2 } as unknown as MatchPreviewInput;
    service.previewRounds(input);
    const req = http.expectOne(api('matches/preview'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(input);
    req.flush({ is_valid: false });
    expect(service.preview.value()).toEqual({ is_valid: false });
  });

  it('previewRounds: a newer preview cancels an older one, keeping the shown value', () => {
    const input = {} as MatchPreviewInput;
    service.previewRounds(input);
    http.expectOne(api('matches/preview')).flush({ is_valid: false });
    service.previewRounds(input);
    const stale = http.expectOne(api('matches/preview'));
    expect(service.preview.value()).toEqual({ is_valid: false });
    service.previewRounds(input);
    expect(stale.cancelled).toBe(true);
    http.expectOne(api('matches/preview')).flush({ is_valid: true });
    expect(service.preview.value()).toEqual({ is_valid: true });
  });

  it('clearPreview: forgets the last preview', () => {
    service.previewRounds({} as MatchPreviewInput);
    http.expectOne(api('matches/preview')).flush({ is_valid: true });
    service.clearPreview();
    expect(service.preview.value()).toBeUndefined();
  });
});
