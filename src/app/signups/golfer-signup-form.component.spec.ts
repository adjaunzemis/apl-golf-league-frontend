import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { GolferSignupFormComponent } from './golfer-signup-form.component';
import { TeamsService } from '../teams/teams.service';
import { GolferRegistrationService } from '../golfers/golfer-registration.service';
import { NotificationService } from '../notifications/notification.service';
import { FreeAgentCadence } from '../shared/free-agent.model';
import { Golfer, GolferAffiliation } from '../shared/golfer.model';
import { apiError, mockNotificationService } from '../testing/component-testing';

describe('GolferSignupFormComponent', () => {
  let fixture: ComponentFixture<GolferSignupFormComponent>;
  let component: GolferSignupFormComponent;
  let teamsService: Record<string, ReturnType<typeof vi.fn>>;
  let notifications: ReturnType<typeof mockNotificationService>;

  const alice: Golfer = { id: 1, name: 'Alice', affiliation: GolferAffiliation.APL_EMPLOYEE };
  const middle = { id: 10, name: 'Middle' };

  const create = (mode: 'free-agent' | 'substitute', kind: 'flight' | 'tournament') => {
    fixture = TestBed.createComponent(GolferSignupFormComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('event', { kind, id: 3 });
    fixture.componentRef.setInput('golferOptions', [alice]);
    fixture.componentRef.setInput('divisionOptions', [middle]);
    fixture.detectChanges();
  };

  const submitButton = (): HTMLButtonElement =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Join as'),
    )!;

  beforeEach(() => {
    teamsService = {
      addFlightFreeAgent: vi.fn(() => of({})),
      addTournamentFreeAgent: vi.fn(() => of({})),
      addSubstitute: vi.fn(() => of({})),
    };
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      imports: [GolferSignupFormComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: NotificationService, useValue: notifications },
        { provide: GolferRegistrationService, useValue: { open: vi.fn() } },
      ],
    });
  });

  it('needs a golfer and a division', () => {
    create('substitute', 'flight');
    expect(submitButton().disabled).toBe(true);
    component.golfer = alice;
    expect(component.ready()).toBe(false);
    component.division = middle;
    expect(component.ready()).toBe(true);
  });

  it("asks a flight's free agents how often they can play", () => {
    create('free-agent', 'flight');
    expect(fixture.nativeElement.textContent).toContain('How often can you play?');
    component.golfer = alice;
    component.division = middle;
    expect(component.ready()).toBe(false);
    component.cadence = FreeAgentCadence.WEEKLY;
    expect(component.ready()).toBe(true);
  });

  it('signs up a flight free agent with the cadence and clears the form', () => {
    create('free-agent', 'flight');
    const changed = vi.fn();
    component.changed.subscribe(changed);
    component.golfer = alice;
    component.division = middle;
    component.cadence = FreeAgentCadence.MONTHLY;
    component.submit();
    expect(teamsService['addFlightFreeAgent']).toHaveBeenCalledWith({
      flight_id: 3,
      golfer_id: 1,
      division_id: 10,
      cadence: FreeAgentCadence.MONTHLY,
    });
    expect(changed).toHaveBeenCalled();
    expect(component.golfer).toBeNull();
  });

  it('signs up a tournament free agent without a cadence', () => {
    create('free-agent', 'tournament');
    expect(fixture.nativeElement.textContent).not.toContain('How often can you play?');
    component.golfer = alice;
    component.division = middle;
    component.submit();
    expect(teamsService['addTournamentFreeAgent']).toHaveBeenCalledWith({
      tournament_id: 3,
      golfer_id: 1,
      division_id: 10,
    });
  });

  it('signs up a substitute', () => {
    create('substitute', 'flight');
    component.golfer = alice;
    component.division = middle;
    component.submit();
    expect(teamsService['addSubstitute']).toHaveBeenCalledWith({
      flight_id: 3,
      golfer_id: 1,
      division_id: 10,
    });
    expect(notifications.showSuccess).toHaveBeenCalled();
  });

  it('keeps the selection when the API rejects it', () => {
    create('substitute', 'flight');
    teamsService['addSubstitute'].mockReturnValue(throwError(() => apiError('Already on a team')));
    component.golfer = alice;
    component.division = middle;
    component.submit();
    expect(notifications.showSuccess).not.toHaveBeenCalled();
    expect(component.golfer).toBe(alice);
    expect(component.saving).toBe(false);
  });

  it('clears a half-made selection when the event changes', () => {
    create('substitute', 'flight');
    component.golfer = alice;
    fixture.componentRef.setInput('event', { kind: 'flight', id: 4 });
    fixture.detectChanges();
    expect(component.golfer).toBeNull();
  });
});
