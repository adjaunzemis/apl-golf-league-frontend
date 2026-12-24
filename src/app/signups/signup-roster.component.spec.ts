import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { SignupRosterComponent } from './signup-roster.component';
import { TeamsService } from '../teams/teams.service';
import { NotificationService } from '../notifications/notification.service';
import { FreeAgentCadence } from '../shared/free-agent.model';
import { mockNotificationService } from '../testing/component-testing';
import { SignupGolfer, SignupTeam } from './signups';

describe('SignupRosterComponent', () => {
  let fixture: ComponentFixture<SignupRosterComponent>;
  let component: SignupRosterComponent;
  let teamsService: Record<string, ReturnType<typeof vi.fn>>;

  const golfer = (id: number, name: string): SignupGolfer => ({
    golfer_id: id,
    name,
    role: 'Free Agent',
    division: 'Middle',
    email: `${name}@Example.com`,
  });
  const team: SignupTeam = {
    team_id: 5,
    name: 'Aces',
    golfers: [
      { ...golfer(1, 'Alice'), role: 'Player' },
      { ...golfer(2, 'Bob'), role: 'CAPTAIN' },
    ],
  };
  const el = () => fixture.nativeElement as HTMLElement;
  const render = () => fixture.detectChanges();

  beforeEach(() => {
    teamsService = {
      deleteFlightFreeAgent: vi.fn(() => of({})),
      deleteTournamentFreeAgent: vi.fn(() => of({})),
      deleteSubstitute: vi.fn(() => of({})),
    };
    TestBed.configureTestingModule({
      imports: [SignupRosterComponent],
      providers: [
        { provide: TeamsService, useValue: teamsService },
        { provide: NotificationService, useValue: mockNotificationService() },
      ],
    });
    fixture = TestBed.createComponent(SignupRosterComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('event', { kind: 'flight', id: 3 });
    fixture.componentRef.setInput('divisions', [{ id: 10, name: 'Middle' }]);
    fixture.componentRef.setInput('teams', [team]);
    fixture.componentRef.setInput('freeAgents', [
      { ...golfer(7, 'Gray'), cadence: FreeAgentCadence.WEEKLY },
    ]);
    fixture.componentRef.setInput('substitutes', [golfer(8, 'Harper')]);
    render();
  });

  const showList = (label: string) => {
    [
      ...el().querySelectorAll<HTMLElement>(
        'p-selectbutton [role="radio"], p-selectbutton button, p-togglebutton',
      ),
    ]
      .find((b) => b.textContent?.includes(label))!
      .click();
    render();
  };

  /** The names of the page's button groups, from their `aria-labelledby`. */
  const groupNames = (root: HTMLElement) =>
    [...root.querySelectorAll('[role="group"]')].map(
      (group) => root.querySelector(`#${group.getAttribute('aria-labelledby')}`)?.textContent,
    );

  it('names the list picker', () => {
    expect(groupNames(el())).toEqual(['Signed up list']);
  });

  it('counts each list and names the captain', () => {
    expect(el().textContent).toContain('Teams (1)');
    expect(el().textContent).toContain('Free agents (1)');
    expect(el().textContent).toContain('Subs (1)');
    expect(el().querySelector('tbody')!.textContent).toContain('Bob');
  });

  it('has no substitutes for a tournament', () => {
    fixture.componentRef.setInput('event', { kind: 'tournament', id: 3 });
    render();
    expect(el().textContent).not.toContain('Subs');
  });

  it('picks a team to update', () => {
    const picked = vi.fn();
    component.teamSelected.subscribe(picked);
    el().querySelector<HTMLButtonElement>('button[aria-label="Update Aces"]')!.click();
    expect(picked).toHaveBeenCalledWith(team);
  });

  it('lists free agents with how often they play, and lets only admins remove them', () => {
    showList('Free agents');
    expect(el().textContent).toContain('Weekly');
    expect(el().querySelector('a[aria-label="Email Gray"]')!.getAttribute('href')).toBe(
      'mailto:gray@example.com',
    );
    expect(el().querySelector('[aria-label="Remove Gray"]')).toBeNull();

    fixture.componentRef.setInput('canRemove', true);
    render();
    const changed = vi.fn();
    component.changed.subscribe(changed);
    el().querySelector<HTMLButtonElement>('button[aria-label="Remove Gray"]')!.click();
    expect(teamsService['deleteFlightFreeAgent']).toHaveBeenCalledWith({
      flight_id: 3,
      golfer_id: 7,
      division_id: 10,
      cadence: FreeAgentCadence.WEEKLY,
    });
    expect(changed).toHaveBeenCalled();
  });

  it('removes a substitute, looking up the division id by name', () => {
    fixture.componentRef.setInput('canRemove', true);
    showList('Subs');
    el().querySelector<HTMLButtonElement>('button[aria-label="Remove Harper"]')!.click();
    expect(teamsService['deleteSubstitute']).toHaveBeenCalledWith({
      flight_id: 3,
      golfer_id: 8,
      division_id: 10,
    });
  });

  it('goes back to Teams when the event changes', () => {
    showList('Subs');
    fixture.componentRef.setInput('event', { kind: 'flight', id: 4 });
    render();
    expect(el().textContent).toContain('Captain');
  });
});
