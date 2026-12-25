import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { DialogService } from 'primeng/dynamicdialog';

import { TeamFormComponent } from './team-form.component';
import { TeamsService } from '../teams/teams.service';
import { GolfersService } from 'src/app/golfers/golfers.service';
import { GolferRegistrationService } from 'src/app/golfers/golfer-registration.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { SignupTeam } from './signups';
import { Golfer, GolferAffiliation } from 'src/app/shared/golfer.model';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';

describe('TeamFormComponent', () => {
  let fixture: ComponentFixture<TeamFormComponent>;
  let component: TeamFormComponent;
  let teamsService: {
    createTeam: ReturnType<typeof vi.fn>;
    updateTeam: ReturnType<typeof vi.fn>;
    deleteTeam: ReturnType<typeof vi.fn>;
  };
  let golfersService: {
    createGolfer: ReturnType<typeof vi.fn>;
    getAllGolfers: ReturnType<typeof vi.fn>;
  };
  let golferRegistration: { open: ReturnType<typeof vi.fn> };
  let notifications: ReturnType<typeof mockNotificationService>;

  const division = (id: number, name: string) => ({ id, name });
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
    golferRegistration = { open: vi.fn() };
    notifications = mockNotificationService();

    TestBed.configureTestingModule({
      imports: [TeamFormComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: GolfersService, useValue: golfersService },
        { provide: NotificationService, useValue: notifications },
        { provide: DialogService, useValue: { open: vi.fn() } },
        { provide: GolferRegistrationService, useValue: golferRegistration },
      ],
    });

    fixture = TestBed.createComponent(TeamFormComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('event', { kind: 'flight', id: 3 });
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
      fixture.componentRef.setInput('allowSubstitutes', true);
      expect(component.roleOptions).toEqual(['Captain', 'Player', 'Substitute']);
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
      component.changed.subscribe(refreshed);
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
      expect(refreshed).toHaveBeenCalled();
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
      const team: SignupTeam = {
        team_id: 5,
        name: 'Aces',
        golfers: [{ golfer_id: 1, name: 'Alice', role: 'Captain', division: 'Senior' }],
      };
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

  it('creates a tournament team with the tournament id', () => {
    fixture.componentRef.setInput('event', { kind: 'tournament', id: 8 });
    fixture.detectChanges();
    buildValidTeam();
    component.submitTeam();
    expect(teamsService.createTeam).toHaveBeenCalledWith(
      expect.objectContaining({ tournament_id: 8, name: 'Aces' }),
    );
    expect(teamsService.createTeam.mock.calls[0][0]).not.toHaveProperty('flight_id');
  });

  it('starts over when the event changes', () => {
    buildValidTeam();
    fixture.componentRef.setInput('event', { kind: 'flight', id: 4 });
    fixture.detectChanges();
    expect(component.teamGolfers).toEqual([]);
    expect(component.teamName).toBe('');
  });

  it('announces what is wrong beside Submit', () => {
    component.teamName = 'Aces';
    fixture.detectChanges();
    const region = fixture.nativeElement.querySelector('#signup-team-errors');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toContain('Team must have a captain.');
    expect(
      fixture.nativeElement.querySelector('#signup-team-name').getAttribute('aria-describedby'),
    ).toBe('signup-team-errors');
  });

  it('lets go of a picked team on Clear', () => {
    const cleared = vi.fn();
    component.cleared.subscribe(cleared);
    fixture.componentRef.setInput('initialTeam', { team_id: 5, name: 'Aces', golfers: [] });
    fixture.detectChanges();
    component.onClear();
    expect(component.teamId).toBeNull();
    expect(cleared).toHaveBeenCalled();
  });

  it('opens Register Golfer from the shared dialog', () => {
    component.onRegisterGolfer();
    expect(golferRegistration.open).toHaveBeenCalled();
  });
});
