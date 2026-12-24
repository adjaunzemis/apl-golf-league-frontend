import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FlightSeasonGridComponent } from './flight-season-grid.component';
import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';

const summary = (
  id: number,
  week: number,
  home: [number, string],
  away: [number, string],
  score: [number, number] | null,
): MatchSummary => ({
  match_id: id,
  week,
  home_team_id: home[0],
  home_team_name: home[1],
  away_team_id: away[0],
  away_team_name: away[1],
  flight_name: 'Monday',
  home_score: score?.[0] ?? null,
  away_score: score?.[1] ?? null,
});

describe('FlightSeasonGridComponent', () => {
  it("shows each week's opponent number, and the result as a scorecard link once played", () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(FlightSeasonGridComponent);
    const pins: [number, string] = [10, 'Pin Seekers'];
    const sand: [number, string] = [20, 'Sand Savers'];
    const birdies: [number, string] = [30, 'Birdie Hunters'];
    fixture.componentRef.setInput('info', {
      weeks: 2,
      start_date: new Date(2026, 4, 4),
    } as FlightInfo);
    fixture.componentRef.setInput('matches', [
      summary(1, 1, pins, sand, [7, 4]),
      summary(2, 2, birdies, pins, null),
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const rows = [...el.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td, th')].map((cell) =>
        cell.textContent?.replace(/\s+/g, ' ').trim(),
      ),
    );
    expect(rows).toEqual([
      ['1', 'Pin Seekers', '2W 7–4', '3'],
      ['2', 'Sand Savers', '1L 4–7', '–'],
      ['3', 'Birdie Hunters', '–', '1'],
    ]);
    const link = el.querySelector<HTMLAnchorElement>('a[aria-label^="Week 1"]')!;
    expect(link.getAttribute('aria-label')).toBe('Week 1, won against Sand Savers: scorecard');
    expect(link.getAttribute('href')).toContain('match=1');
  });
});
