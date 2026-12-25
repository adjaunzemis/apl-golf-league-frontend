import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FlightSubstitutesComponent } from '../flights/flight-home/flight-substitutes/flight-substitutes.component';
import { TournamentTeamsComponent } from '../tournaments/tournament-home/tournament-teams/tournament-teams.component';
import { stubResizeObserver } from '../testing/component-testing';

/**
 * Group contact buttons show only when there's someone to email (#400): an empty list would open
 * a blank `mailto:`.
 */
describe('contact buttons (#400)', () => {
  beforeEach(() => {
    stubResizeObserver();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  /** The page's `mailto:` links, by address list. */
  const mailtos = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]')).map((a) =>
      a.getAttribute('href'),
    );

  const render = <T>(component: Type<T>, inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(component);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const flightTeam = (emails: (string | undefined)[]) => ({
    id: 1,
    name: 'Fore Horsemen',
    golfers: emails.map((email, i) => ({ golfer_id: i + 1, name: `Golfer ${i + 1}`, email })),
  });

  // The flight page's "Email flight" button is a computed on FlightHomeComponent (its spec)
  describe('flight substitutes', () => {
    it('emails the substitutes when someone has an address', () => {
      const el = render(FlightSubstitutesComponent, {
        substitutes: [
          { golfer_id: 9, name: 'Sub', email: 's@example.com' },
          { golfer_id: 10, name: 'Other', email: '' },
        ],
      });
      expect(mailtos(el)).toEqual(['mailto:s@example.com']);
    });

    it('hides Email all when nobody has an address', () => {
      const el = render(FlightSubstitutesComponent, {
        substitutes: [{ golfer_id: 9, name: 'Sub', email: '' }],
      });
      expect(mailtos(el)).toEqual([]);
    });
  });

  describe('tournament teams', () => {
    it('emails the participants when someone has an address', () => {
      const el = render(TournamentTeamsComponent, { teams: [flightTeam(['b@example.com'])] });
      expect(mailtos(el)).toContain('mailto:b@example.com');
    });

    it('hides the buttons when nobody has an address', () => {
      const el = render(TournamentTeamsComponent, { teams: [flightTeam([undefined])] });
      expect(mailtos(el)).toEqual([]);
    });
  });

  // The team page's Email captain and Email team buttons are in TeamHomeComponent's spec
});
