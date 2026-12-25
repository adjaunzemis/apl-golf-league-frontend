import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TournamentLeaderboardComponent } from './tournament-leaderboard.component';
import { TournamentStandings } from 'src/app/shared/tournament.model';

describe('TournamentLeaderboardComponent', () => {
  let fixture: ComponentFixture<TournamentLeaderboardComponent>;
  let el: HTMLElement;

  const standings: TournamentStandings = {
    tournament_id: 1,
    teams: [
      { team_id: 1, team_name: 'Fore Play', gross_score: 80, net_score: 70, position: '' },
      { team_id: 2, team_name: 'Tee Party', gross_score: 76, net_score: 72, position: '' },
    ],
    golfers: [
      {
        golfer_id: 11,
        golfer_name: 'Alex Carter',
        golfer_playing_handicap: 4,
        gross_score: 40,
        net_score: 36,
        position: '',
      },
    ],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TournamentLeaderboardComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(TournamentLeaderboardComponent);
    fixture.componentRef.setInput('standings', standings);
    fixture.componentRef.setInput('teamOf', new Map([[11, { id: 1, name: 'Fore Play' }]]));
    fixture.componentRef.setInput('teamId', 2);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const rows = () =>
    Array.from(el.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim()),
    );
  const pick = (label: string) => {
    Array.from(el.querySelectorAll<HTMLElement>('p-togglebutton'))
      .find((b) => b.textContent?.trim() === label)!
      .click();
    fixture.detectChanges();
  };

  it('ranks teams by gross, and by net when picked', () => {
    expect(rows().map((r) => r.slice(0, 2))).toEqual([
      ['1', 'Tee Party'],
      ['2', 'Fore Play'],
    ]);
    pick('Net');
    expect(rows().map((r) => r.slice(0, 2))).toEqual([
      ['1', 'Fore Play'],
      ['2', 'Tee Party'],
    ]);
  });

  it("marks the team whose scorecard shows, and links each row to its team's scorecard", () => {
    const current = el.querySelector('tr[aria-current]');
    expect(current?.textContent).toContain('Tee Party');
    const link = el.querySelector<HTMLAnchorElement>('a[data-row-link]');
    expect(link?.getAttribute('href')).toBe('/?team=2&tab=scorecard');
    expect(link?.getAttribute('aria-label')).toBe('Tee Party, position 1: scorecard');
  });

  it("lists golfers with their team, opening the team's scorecard", () => {
    pick('Golfers');
    expect(rows()[0]).toEqual(['1', 'Alex CarterFore Play', '4', '40', '36']);
    const link = el.querySelector<HTMLAnchorElement>('a[data-row-link]');
    expect(link?.getAttribute('href')).toBe('/?team=1&tab=scorecard');
    expect(link?.getAttribute('aria-label')).toBe('Alex Carter, position 1: Fore Play scorecard');
  });
});
