import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { DialogService } from 'primeng/dynamicdialog';

import { TeamCreateComponent } from './team-create.component';
import { TeamsService } from '../teams.service';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { FlightDivision, FlightTeam } from 'src/app/shared/flight.model';
import { Golfer, GolferAffiliation } from 'src/app/shared/golfer.model';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';

describe('TeamCreateComponent', () => {
  let fixture: ComponentFixture<TeamCreateComponent>;
  let component: TeamCreateComponent;
  let teamsService: {
    createTeam: ReturnType<typeof vi.fn>;
    updateTeam: ReturnType<typeof vi.fn>;
    deleteTeam: ReturnType<typeof vi.fn>;
  };
  let golfersService: {
    createGolfer: ReturnType<typeof vi.fn>;
    getAllGolfers: ReturnType<typeof vi.fn>;
  };
  let dialogService: { open: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  const division = (id: number, name: string) => ({ id, name }) as FlightDivision;
  const divisions = [division(10, 'Middle'), division(11, 'Senior')];
  const golfer = (id: number, name: string): Golfer => ({
    id,
    name,
    affiliation: GolferAffiliation.APL_EMPLOYEE,
  });
  const alice = golfer(1, 'Alice');
  const bob = golfer(2, 'Bob');

  beforeEach(() => {
    teamsService = {
      createTeam: vi.fn(() => of({ id: 5, name: 'Aces' })),
      updateTeam: vi.fn(() => of({ id: 5, name: 'Aces' })),
      deleteTeam: vi.fn(() => of({ id: 5, name: 'Aces' })),
    };
    golfersService = {
      createGolfer: vi.fn(() => of({ id: 9, name: 'New Golfer' })),
      getAllGolfers: vi.fn(),
    };
    dialogService = { open: vi.fn() };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [TeamCreateComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: GolfersService, useValue: golfersService },
        { provide: NotificationService, useValue: notifications },
      ],
    }).overrideComponent(TeamCreateComponent, {
      set: { providers: [{ provide: DialogService, useValue: dialogService }] },
    });

    fixture = TestBed.createComponent(TeamCreateComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('flightId', 3);
    fixture.componentRef.setInput('divisionOptions', divisions);
    fixture.componentRef.setInput('golferOptions', [alice, bob]);
    fixture.detectChanges();
  });

  const addGolfer = (g: Golfer, role: string, div = divisions[0]) => {
    component.newGolfer = g;
    component.newGolferRole = role;
    component.newGolferDivision = div;
    component.addGolferToTeam();
  };

  const submitButton = (): HTMLButtonElement =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Submit'),
    )!;

  const buildValidTeam = () => {
    component.teamName = '  Aces  ';
    addGolfer(alice, 'Captain');
    addGolfer(bob, 'Player', divisions[1]);
  };

  describe('adding golfers', () => {
    it('ignores the add button until golfer, role and division are chosen', () => {
      component.newGolfer = alice;
      component.addGolferToTeam();
      expect(component.teamGolfers).toEqual([]);
    });

    it('adds the golfer and clears the selection', () => {
      addGolfer(alice, 'Captain');
      expect(component.teamGolfers).toEqual([
        { golfer_id: 1, name: 'Alice', role: 'Captain', division: 'Middle' },
      ]);
      expect(component.newGolfer).toBeNull();
      expect(component.newGolferRole).toBeUndefined();
    });

    it('refuses to add the same golfer twice and says why', () => {
      addGolfer(alice, 'Captain');
      addGolfer(alice, 'Player');
      expect(component.teamGolfers).toHaveLength(1);
      expect(notifications.showWarning).toHaveBeenCalledWith(
        'Golfer Already Added',
        "'Alice' is already on this team.",
      );
    });

    it('removes a golfer', () => {
      buildValidTeam();
      component.removeGolferFromTeam(component.teamGolfers[0]);
      expect(component.teamGolfers.map((g) => g.name)).toEqual(['Bob']);
    });

    it('only offers the Substitute role when substitutes are allowed', () => {
      expect(component.roleOptions).toEqual(['Captain', 'Player']);
    });
  });

  describe('validation', () => {
    it('disables Submit for an empty form without showing errors yet', () => {
      fixture.detectChanges();
      expect(submitButton().disabled).toBe(true);
      expect(fixture.nativeElement.querySelector('[data-testid="team-errors"]')).toBeNull();
    });

    it('lists what is wrong once the user starts and keeps Submit disabled', () => {
      component.teamName = 'Aces';
      addGolfer(alice, 'Player');
      fixture.detectChanges();
      const errors = fixture.nativeElement.querySelector('[data-testid="team-errors"]');
      expect(errors.textContent).toContain('Team must have a captain.');
      expect(submitButton().disabled).toBe(true);
    });

    it('does not call the API when the team is invalid', () => {
      component.teamName = 'Aces';
      component.submitTeam();
      expect(teamsService.createTeam).not.toHaveBeenCalled();
    });

    it('enables Submit for a valid team', () => {
      buildValidTeam();
      fixture.detectChanges();
      expect(component.validationErrors).toEqual([]);
      expect(submitButton().disabled).toBe(false);
    });
  });

  describe('submitting', () => {
    it('creates a new team with division ids and a trimmed name', () => {
      const refreshed = vi.fn();
      component.refreshTeamsForFlight.subscribe(refreshed);
      buildValidTeam();

      component.submitTeam();

      expect(teamsService.createTeam).toHaveBeenCalledWith({
        flight_id: 3,
        name: 'Aces',
        golfers: [
          { golfer_id: 1, golfer_name: 'Alice', role: 'Captain', division_id: 10 },
          { golfer_id: 2, golfer_name: 'Bob', role: 'Player', division_id: 11 },
        ],
      });
      expect(notifications.showSuccess).toHaveBeenCalled();
      expect(refreshed).toHaveBeenCalledWith(3);
      expect(component.teamGolfers).toEqual([]);
      expect(component.teamName).toBe('');
    });

    it('keeps the team on screen when the API rejects it', () => {
      teamsService.createTeam.mockReturnValue(
        throwError(() => apiError('Golfer is already on a team')),
      );
      buildValidTeam();
      component.submitTeam();
      expect(notifications.showSuccess).not.toHaveBeenCalled();
      expect(component.teamGolfers).toHaveLength(2);
    });

    it('updates an existing team loaded through initialTeam', () => {
      const team: FlightTeam = {
        team_id: 5,
        name: 'Aces',
        golfers: [{ golfer_id: 1, name: 'Alice', role: 'Captain', division: 'Senior' }],
      } as FlightTeam;
      fixture.componentRef.setInput('initialTeam', team);
      fixture.detectChanges();
      expect(component.teamId).toBe(5);

      component.submitTeam();

      expect(teamsService.updateTeam).toHaveBeenCalledWith(
        expect.objectContaining({ id: 5, flight_id: 3, name: 'Aces' }),
      );
      expect(teamsService.createTeam).not.toHaveBeenCalled();
    });

    it('deletes an existing team', () => {
      fixture.componentRef.setInput('initialTeam', { team_id: 5, name: 'Aces', golfers: [] });
      fixture.detectChanges();
      component.deleteTeam();
      expect(teamsService.deleteTeam).toHaveBeenCalledWith(5);
      expect(component.teamId).toBeNull();
    });
  });

  describe('registering a golfer', () => {
    it('creates the golfer from the dialog result and refreshes the golfer list', () => {
      const onClose = new Subject<unknown>();
      dialogService.open.mockReturnValue({ onClose });
      component.onRegisterGolfer();

      onClose.next({
        name: 'New Golfer',
        affiliation: GolferAffiliation.APL_RETIREE,
        email: 'n@example.com',
        phone: '',
      });

      expect(golfersService.createGolfer).toHaveBeenCalledWith(
        'New Golfer',
        GolferAffiliation.APL_RETIREE,
        'n@example.com',
        null,
      );
      expect(golfersService.getAllGolfers).toHaveBeenCalled();
    });

    it('does nothing when the dialog is cancelled', () => {
      const onClose = new Subject<unknown>();
      dialogService.open.mockReturnValue({ onClose });
      component.onRegisterGolfer();
      onClose.next(undefined);
      expect(golfersService.createGolfer).not.toHaveBeenCalled();
    });
  });
});
