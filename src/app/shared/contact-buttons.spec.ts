import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FlightSubstitutesComponent } from '../flights/flight-home/flight-substitutes/flight-substitutes.component';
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

  // The tournament page's "Email golfers" is in TournamentHomeComponent's spec, and the team
  // page's Email captain and Email team buttons are in TeamHomeComponent's spec
});
