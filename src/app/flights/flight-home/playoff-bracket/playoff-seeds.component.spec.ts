import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { PlayoffSeedsComponent, sharedSeed } from './playoff-seeds.component';
import { FlightsService } from '../../flights.service';
import { FlightTeam } from 'src/app/shared/flight.model';
import { NotificationService } from 'src/app/notifications/notification.service';
import { apiError, mockNotificationService } from 'src/app/testing/component-testing';

const team = (team_id: number, name: string, seed: number | null) =>
  ({ flight_id: 4, team_id, name, seed, golfers: [] }) as FlightTeam;

describe('sharedSeed', () => {
  it('finds a seed used twice, ignoring teams without one', () => {
    expect(sharedSeed([1, 2, null, undefined, null])).toBeUndefined();
    expect(sharedSeed([3, 1, 3])).toBe(3);
  });
});

describe('PlayoffSeedsComponent', () => {
  let fixture: ComponentFixture<PlayoffSeedsComponent>;
  let component: PlayoffSeedsComponent;
  let response: Subject<FlightTeam[]>;
  let setSeeds: ReturnType<typeof vi.fn>;
  let notifications: ReturnType<typeof mockNotificationService>;

  beforeEach(() => {
    response = new Subject<FlightTeam[]>();
    setSeeds = vi.fn(() => response);
    notifications = mockNotificationService();
    TestBed.configureTestingModule({
      imports: [PlayoffSeedsComponent],
      providers: [
        { provide: FlightsService, useValue: { setSeeds } },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    fixture = TestBed.createComponent(PlayoffSeedsComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('flightId', 4);
    fixture.componentRef.setInput('teams', [
      team(1, 'Bogeys', null),
      team(2, 'Aces', 2),
      team(3, 'Chips', 1),
    ]);
    component.visible.set(true);
    fixture.detectChanges();
  });

  const form = () => component['form'];
  const labels = () =>
    Array.from(document.body.querySelectorAll('label[for^="seed-"]')).map((l) =>
      l.textContent?.trim(),
    );

  it('lists the teams by seed, then those without one by name', () => {
    expect(labels()).toEqual(['Chips', 'Aces', 'Bogeys']);
    expect(form().getRawValue()).toEqual({ '1': null, '2': 2, '3': 1 });
  });

  it('refuses two teams with the same seed, as the API does', () => {
    form().controls['1'].setValue(2);
    fixture.detectChanges();
    expect(document.body.textContent).toContain('Two teams have seed 2');
    component.save();
    expect(setSeeds).not.toHaveBeenCalled();
  });

  it('saves every seed at once, leaving out teams without one, and closes', () => {
    const saved = vi.fn();
    component.saved.subscribe(saved);
    // Swap the top two seeds
    form().controls['2'].setValue(1);
    form().controls['3'].setValue(2);
    component.save();
    expect(setSeeds).toHaveBeenCalledWith(4, [
      { team_id: 2, seed: 1 },
      { team_id: 3, seed: 2 },
    ]);

    const teams = [team(2, 'Aces', 1)];
    response.next(teams);
    expect(component.visible()).toBe(false);
    expect(saved).toHaveBeenCalledWith(teams);
    expect(notifications.showSuccess).toHaveBeenCalled();
  });

  it('stays open when saving fails; the error interceptor has said why', () => {
    component.save();
    response.error(apiError('Only playoff flights have seeds'));
    expect(component.visible()).toBe(true);
    expect(component['saving']()).toBe(false);
    expect(notifications.showError).not.toHaveBeenCalled();
  });

  it('starts again from the saved seeds when reopened', () => {
    form().controls['1'].setValue(5);
    component.visible.set(false);
    fixture.detectChanges();
    component.visible.set(true);
    fixture.detectChanges();
    expect(form().getRawValue()['1']).toBeNull();
  });
});
