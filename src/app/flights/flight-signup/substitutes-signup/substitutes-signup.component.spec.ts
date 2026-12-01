import type { Mock } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { SubstitutesSignupComponent } from './substitutes-signup.component';
import { TeamsService } from 'src/app/teams/teams.service';
import { NotificationService } from 'src/app/notifications/notification.service';
import { FlightDivision, FlightGolfer } from 'src/app/shared/flight.model';
import { Golfer, GolferAffiliation } from 'src/app/shared/golfer.model';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';

describe('SubstitutesSignupComponent', () => {
  let fixture: ComponentFixture<SubstitutesSignupComponent>;
  let component: SubstitutesSignupComponent;
  let teamsService: {
    addSubstitute: ReturnType<typeof vi.fn>;
    deleteSubstitute: ReturnType<typeof vi.fn>;
  };
  let notifications: ReturnType<typeof mockNotificationService>;
  let refreshed: Mock<(id: number) => void>;

  const divisions = [
    { id: 10, name: 'Middle' },
    { id: 11, name: 'Senior' },
  ] as FlightDivision[];
  const alice: Golfer = { id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE };

  beforeEach(() => {
    teamsService = {
      addSubstitute: vi.fn(() => of({})),
      deleteSubstitute: vi.fn(() => of({})),
    };
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      imports: [SubstitutesSignupComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    fixture = TestBed.createComponent(SubstitutesSignupComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('substitutes', []);
    fixture.componentRef.setInput('golferOptions', [alice]);
    fixture.componentRef.setInput('flightId', 3);
    fixture.componentRef.setInput('divisionOptions', divisions);
    refreshed = vi.fn<(id: number) => void>();
    component.refreshTeamsForFlight.subscribe(refreshed);
    fixture.detectChanges();
  });

  it('needs both a golfer and a division before adding', () => {
    component.newGolfer = alice;
    component.addGolfer();
    component.newGolfer = null;
    component.newGolferDivision = divisions[0];
    component.addGolfer();
    expect(teamsService.addSubstitute).not.toHaveBeenCalled();
  });

  it('adds a substitute, refreshes the flight and clears the selection', () => {
    component.newGolfer = alice;
    component.newGolferDivision = divisions[1];
    component.addGolfer();

    expect(teamsService.addSubstitute).toHaveBeenCalledWith({
      flight_id: 3,
      golfer_id: 1,
      division_id: 11,
    });
    expect(notifications.showSuccess).toHaveBeenCalled();
    expect(refreshed).toHaveBeenCalledWith(3);
    expect(component.newGolfer).toBeNull();
    expect(component.newGolferDivision).toBeNull();
  });

  it('keeps the selection when the API rejects the substitute', () => {
    teamsService.addSubstitute.mockReturnValue(throwError(() => apiError('Already signed up')));
    component.newGolfer = alice;
    component.newGolferDivision = divisions[0];
    component.addGolfer();
    expect(refreshed).not.toHaveBeenCalled();
    expect(component.newGolfer).toBe(alice);
  });

  it('removes a substitute, looking up the division id by name', () => {
    const sub: FlightGolfer = {
      golfer_id: 1,
      name: 'Alice',
      role: 'Substitute',
      division: 'Senior',
    };
    component.removeGolfer(sub);
    expect(teamsService.deleteSubstitute).toHaveBeenCalledWith({
      flight_id: 3,
      golfer_id: 1,
      division_id: 11,
    });
    expect(refreshed).toHaveBeenCalledWith(3);
  });

  it('clears a half-made selection when the flight changes', () => {
    component.newGolfer = alice;
    fixture.componentRef.setInput('flightId', 4);
    fixture.detectChanges();
    expect(component.newGolfer).toBeNull();
  });
});
