import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FlightMatchesComponent } from './flight-matches.component';
import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';

const info = { id: 1, weeks: 3, start_date: new Date(2026, 5, 1) } as FlightInfo;

function match(
  id: number,
  week: number,
  home: number,
  away: number,
  played: boolean,
): MatchSummary {
  return {
    match_id: id,
    week,
    home_team_id: home,
    home_team_name: `Team ${home}`,
    away_team_id: away,
    away_team_name: `Team ${away}`,
    flight_name: 'Monday',
    home_score: played ? 8 : null,
    away_score: played ? 3 : null,
  };
}

// Three teams: one sits out each week
const matches = [match(1, 1, 1, 2, true), match(2, 2, 1, 3, false), match(3, 3, 2, 3, false)];

describe('FlightMatchesComponent', () => {
  let fixture: ComponentFixture<FlightMatchesComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  /** Each row's cells, joined with spaces. */
  const text = (tr: Element) =>
    Array.from(tr.querySelectorAll('td'))
      .map((td) => td.textContent?.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(' ');
  const rows = () => Array.from(el().querySelectorAll('tbody tr')).map(text);
  const button = (label: string) =>
    el().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(FlightMatchesComponent);
    fixture.componentRef.setInput('info', info);
    fixture.componentRef.setInput('matches', matches);
    fixture.componentRef.setInput('today', new Date(2026, 5, 9)); // week 2
    fixture.detectChanges();
  });

  it('opens on the current week and shows who has a bye', () => {
    expect(rows()).toEqual(['Team 1 vs Team 3', 'Team 2 Bye']);
  });

  it('steps through the weeks, and stops at the ends', () => {
    button('Previous week').click();
    fixture.detectChanges();
    expect(rows()[0]).toContain('Team 1');
    expect(rows()[0]).toContain('8 – 3');
    expect(button('Previous week').disabled).toBe(true);

    button('Next week').click();
    button('Next week').click();
    fixture.detectChanges();
    expect(rows()[0]).toBe('Team 2 vs Team 3');
    expect(button('Next week').disabled).toBe(true);
  });

  it('links a played match to its scorecard, and not an unplayed one', () => {
    fixture.componentInstance.week.set(1);
    fixture.detectChanges();
    const link = el().querySelector<HTMLAnchorElement>('a[data-row-link]')!;
    expect(link.getAttribute('href')).toContain('match=1');
    expect(link.getAttribute('aria-label')).toBe('Scorecard: Team 1 8 – 3 Team 2');

    fixture.componentInstance.week.set(2);
    fixture.detectChanges();
    expect(el().querySelector('a[data-row-link]')).toBeNull();
  });

  it("lists one team's season, byes included, in the full season view", () => {
    fixture.componentInstance.view.set('season');
    fixture.componentInstance.seasonTeamId.set(3);
    fixture.detectChanges();
    const season = Array.from(el().querySelectorAll('.\\@3xl\\:hidden tbody tr')).map(text);
    expect(season).toEqual(['1 · Jun 1 Bye', '2 · Jun 8 at Team 1', '3 · Jun 15 at Team 2']);
  });
});
