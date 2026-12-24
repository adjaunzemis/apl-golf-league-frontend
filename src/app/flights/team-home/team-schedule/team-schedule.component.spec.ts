import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { matchResult, TeamScheduleComponent } from './team-schedule.component';
import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';

const match = (
  id: number,
  week: number,
  score: [number, number] | null,
  home = 1,
  away = 2,
): MatchSummary => ({
  match_id: id,
  week,
  home_team_id: home,
  home_team_name: home === 1 ? 'Sand Baggers' : 'Pin Seekers',
  away_team_id: away,
  away_team_name: away === 1 ? 'Sand Baggers' : 'Pin Seekers',
  flight_name: 'Monday',
  home_score: score?.[0] ?? null,
  away_score: score?.[1] ?? null,
});

describe('TeamScheduleComponent', () => {
  function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(TeamScheduleComponent);
    fixture.componentRef.setInput('teamId', 1);
    fixture.componentRef.setInput('info', {
      weeks: 4,
      start_date: new Date(2026, 4, 4),
    } as FlightInfo);
    fixture.componentRef.setInput('matches', [
      match(1, 1, [7, 4]),
      match(2, 2, [8, 3], 2, 1),
      match(4, 4, null),
    ]);
    fixture.componentRef.setInput('today', new Date(2026, 4, 25)); // week 4
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the result by letter and the score from the team’s side', () => {
    const el = render();
    const rows = [...el.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')].slice(2, 5).map((td) => td.textContent?.trim()),
    );
    expect(rows).toEqual([
      ['Pin Seekers', 'W', '7 – 4'],
      ['at Pin Seekers', 'L', '3 – 8'],
      ['Bye', '', '–'],
      ['Pin Seekers', '', 'This week'],
    ]);
  });

  it('links played rows to their scorecard, and only them', () => {
    const el = render();
    const links = [...el.querySelectorAll<HTMLAnchorElement>('a[data-row-link]')];
    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual([
      'Scorecard: week 1, Won 7 – 4',
      'Scorecard: week 2, Lost 3 – 8',
    ]);
    expect(links[0].getAttribute('href')).toContain('match=1');
    const unplayed = el.querySelectorAll('tbody tr')[3];
    expect(unplayed.classList).not.toContain('cursor-pointer');
  });

  it('opens the scorecard from anywhere on a played row', () => {
    const el = render();
    const link = el.querySelector<HTMLAnchorElement>('a[data-row-link]')!;
    const click = vi.spyOn(link, 'click');
    (el.querySelector('tbody tr td') as HTMLElement).click();
    expect(click).toHaveBeenCalled();
  });

  it('calls a tie a tie', () => {
    expect(matchResult([5.5, 5.5])).toBe('T');
    expect(matchResult(null)).toBeUndefined();
  });
});
