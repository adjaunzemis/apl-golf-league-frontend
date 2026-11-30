import { HttpTestingController } from '@angular/common/http/testing';

import { TournamentsService } from './tournaments.service';
import {
  api,
  collect,
  expectLoadEmits,
  ListenerCase,
  setupServiceTest,
} from '../testing/service-testing';
import { TournamentCreate, TournamentData, TournamentInfo } from '../shared/tournament.model';
import { TournamentInput } from '../shared/match.model';

describe('TournamentsService', () => {
  let service: TournamentsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(TournamentsService)));
  afterEach(() => http.verify());

  const cases: ListenerCase<TournamentsService>[] = [
    {
      name: 'getInfo',
      load: (s) => s.getInfo(5),
      listener: (s) => s.getInfoUpdateListener(),
      url: 'tournaments/info/5',
    },
    {
      name: 'getDivisions',
      load: (s) => s.getDivisions(5),
      listener: (s) => s.getDivisionsUpdateListener(),
      url: 'tournaments/divisions/5',
    },
    {
      name: 'getTeams',
      load: (s) => s.getTeams(5),
      listener: (s) => s.getTeamsUpdateListener(),
      url: 'tournaments/teams/5',
    },
    {
      name: 'getFreeAgents',
      load: (s) => s.getFreeAgents(5),
      listener: (s) => s.getFreeAgentsUpdateListener(),
      url: 'tournaments/free-agents/5',
    },
    {
      name: 'getStandings',
      load: (s) => s.getStandings(5),
      listener: (s) => s.getStandingsUpdateListener(),
      url: 'tournaments/standings/5',
    },
    {
      name: 'getStatistics',
      load: (s) => s.getStatistics(5),
      listener: (s) => s.getStatisticsUpdateListener(),
      url: 'tournaments/statistics/5',
    },
    {
      name: 'getRoundsForTeam',
      load: (s) => s.getRoundsForTeam(5),
      listener: (s) => s.getRoundsForTeamUpdateListener(),
      url: 'tournaments/team-rounds/5',
    },
  ];

  it.each(cases)('$name: GET $url and emit the response', (c) => expectLoadEmits(service, http, c));

  describe('getList', () => {
    it('requests the given year and converts present date strings to Dates', () => {
      const emitted = collect(service.getListUpdateListener());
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

      const [list] = emitted as TournamentInfo[][];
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
    const emitted = collect(service.getTournamentUpdateListener());
    service.getTournament(9);
    http.expectOne(api('tournaments/9')).flush({ id: 9, date: '2026-06-01' });

    const [data] = emitted as TournamentData[];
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
