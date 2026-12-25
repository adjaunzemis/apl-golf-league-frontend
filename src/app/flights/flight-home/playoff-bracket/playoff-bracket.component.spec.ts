import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PlayoffBracketComponent } from './playoff-bracket.component';
import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';

const match = (id: number, week: number, home: string, away: string, homeScore: number | null) =>
  ({
    match_id: id,
    week,
    home_team_id: id * 10,
    home_team_name: home,
    away_team_id: id * 10 + 1,
    away_team_name: away,
    flight_name: 'Playoffs',
    home_score: homeScore,
    away_score: homeScore === null ? null : 11 - homeScore,
  }) as MatchSummary;

describe('PlayoffBracketComponent', () => {
  let fixture: ComponentFixture<PlayoffBracketComponent>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(PlayoffBracketComponent);
    el = fixture.nativeElement;
  });

  it('shows a skeleton until the flight and its matches load', () => {
    fixture.detectChanges();
    expect(el.querySelector('[aria-busy="true"][aria-label="Loading bracket"]')).not.toBeNull();
  });

  describe('loaded', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('info', {
        num_teams: 4,
        weeks: 2,
        start_date: new Date(2026, 5, 8),
      } as FlightInfo);
      fixture.componentRef.setInput('matches', [
        match(1, 1, 'Tee Party', 'Bunker Buddies', 6.5),
        match(2, 1, 'Putt Pirates', 'Links Legends', null),
      ]);
      fixture.componentRef.setInput('today', new Date(2026, 5, 10)); // the semifinals' week
      fixture.detectChanges();
    });

    it('links a played match to its scorecard, and nothing else', () => {
      const links = [...el.querySelectorAll<HTMLAnchorElement>('a')];
      // The wide and the narrow layouts each have the card
      expect(new Set(links.map((a) => a.getAttribute('aria-label')))).toEqual(
        new Set(['Scorecard: Tee Party 6.5 – 4.5 Bunker Buddies']),
      );
      expect(links[0].getAttribute('href')).toContain('match=1');
      expect(el.querySelector('[aria-label="Putt Pirates vs Links Legends"]')).not.toBeNull();
    });

    it("shows each seeded team's seed beside its name (backend #486)", () => {
      fixture.componentRef.setInput(
        'seeds',
        new Map([
          [10, 1],
          [11, 4],
          [20, 2],
        ]),
      );
      fixture.detectChanges();
      expect(
        el.querySelector('[aria-label="Scorecard: (1) Tee Party 6.5 – 4.5 (4) Bunker Buddies"]'),
      ).not.toBeNull();
      // Links Legends has no seed
      expect(el.querySelector('[aria-label="(2) Putt Pirates vs Links Legends"]')).not.toBeNull();
      const card = el.querySelector('a')!;
      const texts = [...card.querySelectorAll('span')]
        .filter((span) => span.children.length === 0)
        .map((span) => span.textContent?.trim());
      expect(texts).toEqual(['1', 'Tee Party', '6.5', '4', 'Bunker Buddies', '4.5']);
    });

    it("puts the winner through, and the undecided side as 'To be decided'", () => {
      const final = el.querySelector('section[aria-label="Final"]')!;
      const sides = [...final.querySelectorAll('li span')]
        .filter((span) => span.children.length === 0)
        .map((span) => span.textContent?.trim());
      expect(sides).toEqual(['Tee Party', 'To be decided']);
    });

    it('starts the phone view on the current round, with the next one under it', () => {
      expect(fixture.componentInstance.shownRound()).toBe(1);
      expect(fixture.componentInstance.shownRounds().map((r) => r.name)).toEqual([
        'Semifinals',
        'Final',
      ]);
      fixture.componentInstance.shownRound.set(2);
      expect(fixture.componentInstance.shownRounds().map((r) => r.name)).toEqual(['Final']);
    });
  });
});
