import { HttpTestingController } from '@angular/common/http/testing';

import { FlightsService } from './flights.service';
import {
  api,
  expectLoadHolds,
  RequestStateCase,
  setupServiceTest,
} from '../testing/service-testing';
import { FlightCreate, FlightData, FlightInfo } from '../shared/flight.model';

describe('FlightsService', () => {
  let service: FlightsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(FlightsService)));
  afterEach(() => http.verify());

  const cases: RequestStateCase<FlightsService>[] = [
    {
      name: 'getInfo',
      load: (s) => s.getInfo(7),
      state: (s) => s.info,
      url: 'flights/info/7',
    },
    {
      name: 'getDivisions',
      load: (s) => s.getDivisions(7),
      state: (s) => s.divisions,
      url: 'flights/divisions/7',
    },
    {
      name: 'getTeams',
      load: (s) => s.getTeams(7),
      state: (s) => s.teams,
      url: 'flights/teams/7',
    },
    {
      name: 'getSubstitutes',
      load: (s) => s.getSubstitutes(7),
      state: (s) => s.substitutes,
      url: 'flights/substitutes/7',
    },
    {
      name: 'getFreeAgents',
      load: (s) => s.getFreeAgents(7),
      state: (s) => s.freeAgents,
      url: 'flights/free-agents/7',
    },
    {
      name: 'getStandings',
      load: (s) => s.getStandings(7),
      state: (s) => s.standings,
      url: 'flights/standings/7',
    },
    {
      name: 'getStatistics',
      load: (s) => s.getStatistics(7),
      state: (s) => s.statistics,
      url: 'flights/statistics/7',
    },
    {
      name: 'getMatches',
      load: (s) => s.getMatches(7),
      state: (s) => s.matches,
      url: 'flights/matches/7',
    },
  ];

  it.each(cases)('$name: GET $url and hold the response', (c) => expectLoadHolds(service, http, c));

  it('getTeams: can refresh without going back to loading', () => {
    service.getTeams(5);
    http.expectOne(api('flights/teams/5')).flush([{ id: 1 }]);
    service.getTeams(5, { keepValue: true });
    expect(service.teams.value()).toEqual([{ id: 1 }]);
    http.expectOne(api('flights/teams/5')).flush([{ id: 1 }, { id: 2 }]);
    expect(service.teams.value()).toHaveLength(2);
  });

  describe('getList', () => {
    const raw = {
      id: 1,
      start_date: '2026-05-01',
      signup_start_date: '2026-03-01',
      signup_stop_date: '2026-04-15',
    };

    it('requests the given year and converts date strings to Dates', () => {
      service.getList(2026);
      http.expectOne(api('flights/?year=2026&')).flush([raw]);

      const list = service.list.value() as FlightInfo[];
      expect(list).toHaveLength(1);
      expect(list[0].start_date).toEqual(new Date('2026-05-01'));
      expect(list[0].signup_start_date).toEqual(new Date('2026-03-01'));
      expect(list[0].signup_stop_date).toEqual(new Date('2026-04-15'));
    });

    it('omits the year parameter when no year is given', () => {
      service.getList();
      http.expectOne(api('flights/')).flush([]);
    });
  });

  it('getData: GET flights/:id and converts date strings to Dates', () => {
    service.getData(3);
    http.expectOne(api('flights/3')).flush({
      id: 3,
      start_date: '2026-05-01',
      signup_start_date: '2026-03-01',
      signup_stop_date: '2026-04-15',
    });

    const data = service.data.value() as FlightData;
    expect(data.start_date).toEqual(new Date('2026-05-01'));
    expect(data.signup_start_date).toEqual(new Date('2026-03-01'));
    expect(data.signup_stop_date).toEqual(new Date('2026-04-15'));
  });

  it('createFlight: POST flights/ with the flight', () => {
    const flight = { name: 'A' } as FlightCreate;
    service.createFlight(flight).subscribe();
    const req = http.expectOne(api('flights/'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(flight);
    req.flush({});
  });

  it('updateFlight: PUT flights/:id with the flight', () => {
    const flight = { id: 4, name: 'A' } as FlightCreate;
    service.updateFlight(flight).subscribe();
    const req = http.expectOne(api('flights/4'));
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBe(flight);
    req.flush({});
  });

  it('setSeeds: PUT flights/seeds/:id with every seed', () => {
    const seeds = [{ team_id: 7, seed: 1 }];
    service.setSeeds(4, seeds).subscribe();
    const req = http.expectOne(api('flights/seeds/4'));
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBe(seeds);
    req.flush([]);
  });
});
