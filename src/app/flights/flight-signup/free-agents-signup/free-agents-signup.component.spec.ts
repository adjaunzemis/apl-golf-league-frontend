import type { Mock } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { FreeAgentsSignupComponent } from './free-agents-signup.component';
import { TeamsService } from 'src/app/teams/teams.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { FlightDivision, FlightFreeAgentGolfer } from 'src/app/shared/flight.model';
import { FreeAgentCadence } from 'src/app/shared/free-agent.model';
import { Golfer, GolferAffiliation } from 'src/app/shared/golfer.model';
import { mockNotificationService } from 'src/app/testing/component-testing';

describe('FreeAgentsSignupComponent', () => {
  let fixture: ComponentFixture<FreeAgentsSignupComponent>;
  let component: FreeAgentsSignupComponent;
  let teamsService: Record<
    | 'addFlightFreeAgent'
    | 'deleteFlightFreeAgent'
    | 'addTournamentFreeAgent'
    | 'deleteTournamentFreeAgent',
    ReturnType<typeof vi.fn>
  >;

  const divisions = [{ id: 10, name: 'Middle' }] as FlightDivision[];
  const alice: Golfer = { id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE };
  const aliceFreeAgent = {
    golfer_id: 1,
    name: 'Alice',
    division: 'Middle',
    cadence: FreeAgentCadence.WEEKLY,
  } as FlightFreeAgentGolfer;

  const create = (ids: { flightId?: number; tournamentId?: number }) => {
    teamsService = {
      addFlightFreeAgent: vi.fn(() => of({})),
      deleteFlightFreeAgent: vi.fn(() => of({})),
      addTournamentFreeAgent: vi.fn(() => of({})),
      deleteTournamentFreeAgent: vi.fn(() => of({})),
    };
    TestBed.configureTestingModule({
      imports: [FreeAgentsSignupComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: NotificationService, useValue: mockNotificationService() },
      ],
    });
    fixture = TestBed.createComponent(FreeAgentsSignupComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('freeAgents', []);
    fixture.componentRef.setInput('golferOptions', [alice]);
    fixture.componentRef.setInput('divisionOptions', divisions);
    if (ids.flightId) fixture.componentRef.setInput('flightId', ids.flightId);
    if (ids.tournamentId) fixture.componentRef.setInput('tournamentId', ids.tournamentId);
    fixture.detectChanges();
  };

  const select = (cadence: FreeAgentCadence | null) => {
    component.newGolfer = alice;
    component.newGolferDivision = divisions[0];
    component.newGolferCadence = cadence;
  };

  describe('for a flight', () => {
    let refreshed: Mock<(id: number) => void>;

    beforeEach(() => {
      create({ flightId: 3 });
      refreshed = vi.fn<(id: number) => void>();
      component.refreshTeamsForFlight.subscribe(refreshed);
    });

    it('requires a cadence', () => {
      select(null);
      component.addGolfer();
      expect(teamsService.addFlightFreeAgent).not.toHaveBeenCalled();
    });

    it('signs up a free agent with cadence and refreshes the flight', () => {
      select(FreeAgentCadence.BIWEEKLY);
      component.addGolfer();
      expect(teamsService.addFlightFreeAgent).toHaveBeenCalledWith({
        flight_id: 3,
        golfer_id: 1,
        division_id: 10,
        cadence: FreeAgentCadence.BIWEEKLY,
      });
      expect(refreshed).toHaveBeenCalledWith(3);
      expect(component.newGolferCadence).toBeNull();
    });

    it('removes a free agent', () => {
      component.removeGolfer(aliceFreeAgent);
      expect(teamsService.deleteFlightFreeAgent).toHaveBeenCalledWith({
        flight_id: 3,
        golfer_id: 1,
        division_id: 10,
        cadence: FreeAgentCadence.WEEKLY,
      });
    });
  });

  describe('for a tournament', () => {
    let refreshed: Mock<(id: number) => void>;

    beforeEach(() => {
      create({ tournamentId: 8 });
      refreshed = vi.fn<(id: number) => void>();
      component.refreshTeamsForTournament.subscribe(refreshed);
    });

    it('does not need a cadence', () => {
      select(null);
      component.addGolfer();
      expect(teamsService.addTournamentFreeAgent).toHaveBeenCalledWith({
        tournament_id: 8,
        golfer_id: 1,
        division_id: 10,
      });
      expect(teamsService.addFlightFreeAgent).not.toHaveBeenCalled();
      expect(refreshed).toHaveBeenCalledWith(8);
    });

    it('removes a free agent', () => {
      component.removeGolfer(aliceFreeAgent);
      expect(teamsService.deleteTournamentFreeAgent).toHaveBeenCalledWith({
        tournament_id: 8,
        golfer_id: 1,
        division_id: 10,
      });
    });
  });

  it('needs a golfer and a division', () => {
    create({ flightId: 3 });
    component.newGolferCadence = FreeAgentCadence.WEEKLY;
    component.addGolfer();
    expect(teamsService.addFlightFreeAgent).not.toHaveBeenCalled();
  });
});
