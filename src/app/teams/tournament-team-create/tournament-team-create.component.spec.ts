import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DialogService } from 'primeng/dynamicdialog';
import { GolferRegistrationService } from 'src/app/golfers/golfer-registration.service';

import { TournamentTeamCreateComponent } from './tournament-team-create.component';
import { TeamsService } from '../teams.service';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { TournamentDivision, TournamentTeam } from 'src/app/shared/tournament.model';
import { Golfer, GolferAffiliation } from 'src/app/shared/golfer.model';
import { mockNotificationService } from 'src/app/testing/component-testing';

describe('TournamentTeamCreateComponent', () => {
  let fixture: ComponentFixture<TournamentTeamCreateComponent>;
  let component: TournamentTeamCreateComponent;
  let teamsService: {
    createTeam: ReturnType<typeof vi.fn>;
    updateTeam: ReturnType<typeof vi.fn>;
    deleteTeam: ReturnType<typeof vi.fn>;
  };
  let notifications: ReturnType<typeof mockNotificationService>;

  const divisions = [{ id: 20, name: 'Open' }] as TournamentDivision[];
  const golfer = (id: number, name: string): Golfer => ({
    id,
    name,
    affiliation: GolferAffiliation.APL_EMPLOYEE,
  });

  beforeEach(() => {
    teamsService = {
      createTeam: vi.fn(() => of({ id: 7, name: 'Birdies' })),
      updateTeam: vi.fn(() => of({ id: 7, name: 'Birdies' })),
      deleteTeam: vi.fn(() => of({ id: 7, name: 'Birdies' })),
    };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [TournamentTeamCreateComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: GolfersService, useValue: { createGolfer: vi.fn(), getAllGolfers: vi.fn() } },
        { provide: NotificationService, useValue: notifications },
      ],
    }).overrideComponent(TournamentTeamCreateComponent, {
      set: {
        providers: [
          { provide: DialogService, useValue: { open: vi.fn() } },
          { provide: GolferRegistrationService, useValue: { open: vi.fn() } },
        ],
      },
    });

    fixture = TestBed.createComponent(TournamentTeamCreateComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('tournamentId', 4);
    fixture.componentRef.setInput('divisionOptions', divisions);
    fixture.detectChanges();
  });

  const addGolfer = (g: Golfer, role: string) => {
    component.newGolfer = g;
    component.newGolferRole = role;
    component.newGolferDivision = divisions[0];
    component.addGolferToTeam();
  };

  it('blocks submission until the team meets the API rules', () => {
    component.teamName = 'Birdies';
    addGolfer(golfer(1, 'Alice'), 'Player');
    expect(component.validationErrors).toEqual(['Team must have a captain.']);
    component.submitTeam();
    expect(teamsService.createTeam).not.toHaveBeenCalled();
  });

  it('refuses to add the same golfer twice', () => {
    addGolfer(golfer(1, 'Alice'), 'Captain');
    addGolfer(golfer(1, 'Alice'), 'Player');
    expect(component.teamGolfers).toHaveLength(1);
    expect(notifications.showWarning).toHaveBeenCalled();
  });

  it('creates the team for the tournament and asks the parent to refresh', () => {
    const refreshed = vi.fn();
    component.refreshTeamsForTournament.subscribe(refreshed);
    component.teamName = 'Birdies ';
    addGolfer(golfer(1, 'Alice'), 'Captain');

    component.submitTeam();

    expect(teamsService.createTeam).toHaveBeenCalledWith({
      tournament_id: 4,
      name: 'Birdies',
      golfers: [{ golfer_id: 1, golfer_name: 'Alice', role: 'Captain', division_id: 20 }],
    });
    expect(refreshed).toHaveBeenCalledWith(4);
  });

  it('updates a team loaded through initialTeam', () => {
    fixture.componentRef.setInput('initialTeam', {
      team_id: 7,
      name: 'Birdies',
      golfers: [{ golfer_id: 1, name: 'Alice', role: 'CAPTAIN', division: 'Open' }],
    } as TournamentTeam);
    fixture.detectChanges();

    component.submitTeam();

    expect(teamsService.updateTeam).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, tournament_id: 4 }),
    );
  });
});
