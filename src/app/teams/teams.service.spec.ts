import { HttpTestingController } from '@angular/common/http/testing';

import { TeamsService } from './teams.service';
import { api, setupServiceTest } from '../testing/service-testing';
import { TeamCreate } from '../shared/team.model';
import { Substitute } from '../shared/substitute.model';
import { FlightFreeAgent, TournamentFreeAgent } from '../shared/free-agent.model';

describe('TeamsService', () => {
  let service: TeamsService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = setupServiceTest(TeamsService)));
  afterEach(() => http.verify());

  const golfers = [{ golfer_id: 1, role: 'Captain' }] as unknown as TeamCreate['golfers'];

  describe('createTeam', () => {
    it('sends flight_id for a flight team', () => {
      service.createTeam({ name: 'Aces', flight_id: 3, golfers } as TeamCreate).subscribe();
      const req = http.expectOne(api('teams/'));
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ name: 'Aces', flight_id: 3, golfer_data: golfers });
      req.flush({ id: 1, name: 'Aces' });
    });

    it('sends tournament_id for a tournament team', () => {
      service.createTeam({ name: 'Aces', tournament_id: 8, golfers } as TeamCreate).subscribe();
      const req = http.expectOne(api('teams/'));
      expect(req.request.body).toEqual({ name: 'Aces', tournament_id: 8, golfer_data: golfers });
      req.flush({ id: 1, name: 'Aces' });
    });
  });

  it('updateTeam: PUT teams/:id with flight or tournament id', () => {
    service.updateTeam({ id: 5, name: 'Aces', flight_id: 3, golfers } as TeamCreate).subscribe();
    const flightReq = http.expectOne(api('teams/5'));
    expect(flightReq.request.method).toBe('PUT');
    expect(flightReq.request.body).toEqual({ name: 'Aces', flight_id: 3, golfer_data: golfers });
    flightReq.flush({});

    service
      .updateTeam({ id: 6, name: 'Birdies', tournament_id: 8, golfers } as TeamCreate)
      .subscribe();
    const tournamentReq = http.expectOne(api('teams/6'));
    expect(tournamentReq.request.body).toEqual({
      name: 'Birdies',
      tournament_id: 8,
      golfer_data: golfers,
    });
    tournamentReq.flush({});
  });

  it('deleteTeam: DELETE teams/:id', () => {
    service.deleteTeam(5).subscribe();
    expect(http.expectOne(api('teams/5')).request.method).toBe('DELETE');
  });

  it('substitutes: POST to add, DELETE by flight and golfer to remove', () => {
    const sub = { flight_id: 3, golfer_id: 4 } as Substitute;
    service.addSubstitute(sub).subscribe();
    const add = http.expectOne(api('substitutes/'));
    expect(add.request.method).toBe('POST');
    expect(add.request.body).toBe(sub);
    add.flush(sub);

    service.deleteSubstitute(sub).subscribe();
    const del = http.expectOne(api('substitutes/?flight_id=3&golfer_id=4'));
    expect(del.request.method).toBe('DELETE');
    del.flush(sub);
  });

  it('flight free agents: POST to add, DELETE by flight and golfer to remove', () => {
    const fa = { flight_id: 3, golfer_id: 4 } as FlightFreeAgent;
    service.addFlightFreeAgent(fa).subscribe();
    http.expectOne(api('free-agents/flight/')).flush(fa);
    service.deleteFlightFreeAgent(fa).subscribe();
    const del = http.expectOne(api('free-agents/flight/?flight_id=3&golfer_id=4'));
    expect(del.request.method).toBe('DELETE');
    del.flush(fa);
  });

  it('tournament free agents: POST to add, DELETE by tournament and golfer to remove', () => {
    const fa = { tournament_id: 8, golfer_id: 4 } as TournamentFreeAgent;
    service.addTournamentFreeAgent(fa).subscribe();
    http.expectOne(api('free-agents/tournament/')).flush(fa);
    service.deleteTournamentFreeAgent(fa).subscribe();
    const del = http.expectOne(api('free-agents/tournament/?tournament_id=8&golfer_id=4'));
    expect(del.request.method).toBe('DELETE');
    del.flush(fa);
  });

  it('getFlightTeamData: GET teams/:id and normalise golfer roles to Title case', () => {
    service.getFlightTeamData(5);
    expect(service.flightTeam.loading()).toBe(true);
    http.expectOne(api('teams/5')).flush({
      id: 5,
      golfers: [{ role: 'CAPTAIN' }, { role: 'player' }, { role: null }],
    });
    expect(service.flightTeam.value()).toEqual({
      id: 5,
      golfers: [{ role: 'Captain' }, { role: 'Player' }, { role: null }],
    });
  });

  it('getFlightTeamData: flags an error when the team fails to load', () => {
    service.getFlightTeamData(5);
    http.expectOne(api('teams/5')).flush('down', { status: 500, statusText: 'Error' });
    expect(service.flightTeam.error()).toBe(true);
  });
});
