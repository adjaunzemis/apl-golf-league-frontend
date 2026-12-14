import { HttpTestingController } from '@angular/common/http/testing';

import { TournamentsService } from './tournaments.service';
import {
  api,
  expectLoadHolds,
  RequestStateCase,
  setupServiceTest,
} from '../testing/service-testing';
import { TournamentCreate, TournamentData, TournamentInfo } from '../shared/tournament.model';
import { TournamentInput } from '../shared/match.model';

describe('TournamentsService', () => {
  let service: TournamentsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(TournamentsService)));
  afterEach(() => http.verify());

  const cases: RequestStateCase<TournamentsService>[] = [
    {
      name: 'getInfo',
      load: (s) => s.getInfo(5),
      state: (s) => s.info,
      url: 'tournaments/info/5',
    },
    {
      name: 'getDivisions',
      load: (s) => s.getDivisions(5),
      state: (s) => s.divisions,
      url: 'tournaments/divisions/5',
    },
    {
      name: 'getTeams',
      load: (s) => s.getTeams(5),
      state: (s) => s.teams,
      url: 'tournaments/teams/5',
    },
    {
      name: 'getFreeAgents',
      load: (s) => s.getFreeAgents(5),
      state: (s) => s.freeAgents,
      url: 'tournaments/free-agents/5',
    },
    {
      name: 'getStandings',
      load: (s) => s.getStandings(5),
      state: (s) => s.standings,
      url: 'tournaments/standings/5',
    },
    {
      name: 'getStatistics',
      load: (s) => s.getStatistics(5),
      state: (s) => s.statistics,
      url: 'tournaments/statistics/5',
    },
    {
      name: 'getRoundsForTeam',
      load: (s) => s.getRoundsForTeam(5),
      state: (s) => s.teamRounds,
      url: 'tournaments/team-rounds/5',
    },
    {
      name: 'getTeamScorecard',
      load: (s) => s.getTeamScorecard(5, 7),
      state: (s) => s.teamScorecard,
      url: 'tournaments/5/teams/7/scorecard',
    },
    {
      name: 'getTeamTrackRounds',
      load: (s) => s.getTeamTrackRounds(5, 7),
      state: (s) => s.teamTrackRounds,
      url: 'tournaments/5/teams/7/team-rounds',
    },
  ];

  it.each(cases)('$name: GET $url and hold the response', (c) => expectLoadHolds(service, http, c));

  it('getTeams: can refresh without going back to loading', () => {
    service.getTeams(5);
    http.expectOne(api('tournaments/teams/5')).flush([{ team_id: 1 }]);
    service.getTeams(5, { keepValue: true });
    expect(service.teams.value()).toEqual([{ team_id: 1 }]);
    http.expectOne(api('tournaments/teams/5')).flush([{ team_id: 1 }, { team_id: 2 }]);
    expect(service.teams.value()).toHaveLength(2);
  });

  describe('previewRounds', () => {
    const input = { tournament_id: 5, date_played: new Date(), rounds: [] };

    it('posts the rounds and keeps the last preview while the next loads', () => {
      service.previewRounds(5, input);
      const req = http.expectOne(api('tournaments/5/rounds/preview'));
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toBe(input);
      req.flush({ tournament_id: 5, is_valid: false });

      service.previewRounds(5, input);
      expect(service.preview.value()).toEqual({ tournament_id: 5, is_valid: false });
      http
        .expectOne(api('tournaments/5/rounds/preview'))
        .flush({ tournament_id: 5, is_valid: true });
      expect(service.preview.value()?.is_valid).toBe(true);
    });

    it('clearPreview forgets it', () => {
      service.previewRounds(5, input);
      http.expectOne(api('tournaments/5/rounds/preview')).flush({ tournament_id: 5 });
      service.clearPreview();
      expect(service.preview.value()).toBeUndefined();
    });
  });

  describe('getList', () => {
    it('requests the given year and converts present date strings to Dates', () => {
      service.getList(2026);
      http.expectOne(api('tournaments/?year=2026&')).flush([
        {
          id: 1,
          date: '2026-06-01',
          signup_start_date: '2026-04-01',
          signup_stop_date: '2026-05-15',
        },
        { id: 2 },
      ]);

      const list = service.list.value() as TournamentInfo[];
      expect(list[0].date).toEqual(new Date('2026-06-01'));
      expect(list[0].signup_start_date).toEqual(new Date('2026-04-01'));
      expect(list[0].signup_stop_date).toEqual(new Date('2026-05-15'));
      // Missing dates stay missing rather than becoming Invalid Date.
      expect(list[1].date).toBeUndefined();
    });

    it('omits the year parameter when no year is given', () => {
      service.getList();
      http.expectOne(api('tournaments/')).flush([]);
    });
  });

  it('getTournament: GET tournaments/:id and converts date strings to Dates', () => {
    service.getTournament(9);
    http.expectOne(api('tournaments/9')).flush({ id: 9, date: '2026-06-01' });

    const data = service.tournament.value() as TournamentData;
    expect(data.date).toEqual(new Date('2026-06-01'));
  });

  it('createTournament: POST tournaments', () => {
    const t = { name: 'Open' } as TournamentCreate;
    service.createTournament(t).subscribe();
    const req = http.expectOne(api('tournaments'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(t);
    req.flush({});
  });

  it('updateTournament: PUT tournaments/:id', () => {
    const t = { id: 3, name: 'Open' } as TournamentCreate;
    service.updateTournament(t).subscribe();
    const req = http.expectOne(api('tournaments/3'));
    expect(req.request.method).toBe('PUT');
    req.flush({});
  });

  it('postRounds: POST tournaments/rounds with the input', () => {
    const input = { tournament_id: 3 } as unknown as TournamentInput;
    service.postRounds(input).subscribe();
    const req = http.expectOne(api('tournaments/rounds'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(input);
    req.flush([]);
  });
});
