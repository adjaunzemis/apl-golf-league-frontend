import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FlightStatisticsComponent } from './flight-statistics.component';
import { FlightGolferStatistics, FlightStatistics } from 'src/app/shared/flight.model';
import { GolferStatisticsScoring } from 'src/app/shared/golfer.model';
import { stubResizeObserver } from 'src/app/testing/component-testing';

const scoring = (avg: number): GolferStatisticsScoring => ({
  avg_score: avg,
  avg_score_to_par: avg - 36,
  avg_par_3_score: 3.5,
  avg_par_4_score: 4.5,
  avg_par_5_score: 5.25,
  num_aces: 0,
  num_albatrosses: 0,
  num_eagles: 1,
  num_birdies: 2,
  num_pars: 10,
  num_bogeys: 5,
  num_double_bogeys: 1,
  num_others: 0,
});

const golfer = (
  id: number,
  name: string,
  matches: number,
  role = 'Player',
  team = 1,
): FlightGolferStatistics => ({
  golfer_id: id,
  golfer_name: name,
  golfer_team_id: team,
  golfer_team_role: role,
  num_matches: matches,
  num_rounds: matches,
  num_holes: matches * 9,
  num_par_3_holes: matches * 2,
  num_par_4_holes: matches * 5,
  num_par_5_holes: matches * 2,
  points_won: matches * 5,
  avg_points_won: 5,
  gross_scoring: scoring(44),
  net_scoring: scoring(38),
});

const statistics: FlightStatistics = {
  flight_id: 1,
  golfers: [
    golfer(1, 'Alex Carter', 6),
    golfer(2, 'Blair Nguyen', 1),
    golfer(3, 'Casey Morgan', 5, 'Substitute'),
    golfer(4, 'Dana Patel', 4, 'Player', 2),
  ],
};

describe('FlightStatisticsComponent', () => {
  let fixture: ComponentFixture<FlightStatisticsComponent>;
  let el: HTMLElement;

  beforeAll(() => stubResizeObserver());

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(FlightStatisticsComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('statistics', statistics);
    fixture.detectChanges();
  });

  const headers = () => [...el.querySelectorAll('thead th')];
  const rows = () => [...el.querySelectorAll('tbody tr')];
  const firstRowCells = () =>
    [...el.querySelectorAll('tbody tr:first-child td')].map((td) => td.textContent?.trim());
  const toggle = (label: string) =>
    [...el.querySelectorAll('p-selectbutton p-togglebutton')].find((button) =>
      button.textContent?.includes(label),
    ) as HTMLElement;

  it('shows short column labels, with the full name for screen readers', () => {
    const avgPoints = headers().find((th) => th.textContent?.includes('Avg pts'));
    expect(avgPoints?.querySelector('[aria-hidden="true"]')?.textContent).toBe('Avg pts');
    expect(avgPoints?.querySelector('.sr-only')?.textContent).toBe('Average points won');
    // A label that isn't shortened has nothing hidden
    const golferHeader = headers().find((th) => th.textContent?.includes('Golfer'));
    expect(golferHeader?.querySelector('span[aria-hidden]')).toBeNull();
  });

  it('hides less important columns as the card narrows', () => {
    const points = headers().find((th) => th.textContent?.includes('Total points won'));
    expect(points?.classList).toContain('hidden');
    expect(points?.classList).toContain('@md:table-cell');
  });

  it('leaves out substitutes and golfers with few matches', () => {
    expect(rows().map((tr) => tr.querySelector('td')?.textContent?.trim())).toEqual([
      'Alex Carter',
      'Dana Patel',
    ]);
  });

  it('links each golfer to their page', () => {
    const link = el.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(link.textContent).toBe('Alex Carter');
    expect(link.getAttribute('href')).toBe('/golfer?id=1');
  });

  it('includes substitutes and golfers with few matches when asked', () => {
    fixture.componentInstance.filterLowMatchCount.set(false);
    fixture.componentInstance.showSubstitutes.set(true);
    fixture.detectChanges();
    expect(rows()).toHaveLength(4);
  });

  it('with the teams, adds a Team column and a team filter', () => {
    fixture.componentRef.setInput('teams', [
      { id: 1, name: 'Sand Baggers' },
      { id: 2, name: 'Pin Seekers' },
    ]);
    fixture.detectChanges();
    expect(headers().map((th) => th.textContent?.trim())).toContain('Team');
    expect(firstRowCells()[1]).toBe('Sand Baggers');

    fixture.componentInstance.team.set(2);
    fixture.detectChanges();
    expect(rows().map((tr) => tr.querySelector('td')?.textContent?.trim())).toEqual(['Dana Patel']);
    expect(fixture.componentInstance.filterCount()).toBe(2);
  });

  it('switches between General, Scoring and By hole type', () => {
    toggle('Scoring').click();
    fixture.detectChanges();
    expect(headers().map((th) => th.textContent?.trim())).toContain('Birdies');
  });

  it('switches between gross and net scores', () => {
    expect(firstRowCells()).toContain('44.00');
    toggle('Net').click();
    fixture.detectChanges();
    expect(firstRowCells()).toContain('38.00');
    const toPar = headers().find((th) => th.textContent?.includes('To par'));
    expect(toPar?.querySelector('.sr-only')?.textContent).toBe('Average net score to par');
  });

  it('names the two button groups', () => {
    const names = [...el.querySelectorAll('[role="group"]')].map(
      (group) => el.querySelector(`#${group.getAttribute('aria-labelledby')}`)?.textContent,
    );
    expect(names).toEqual(['Statistics', 'Scoring mode']);
  });
});
