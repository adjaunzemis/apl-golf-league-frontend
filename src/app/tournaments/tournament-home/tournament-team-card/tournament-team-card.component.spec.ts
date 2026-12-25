import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TournamentTeamCardComponent } from './tournament-team-card.component';
import { RoundData } from 'src/app/shared/round.model';
import { TournamentInfo, TournamentTeamRound } from 'src/app/shared/tournament.model';

describe('TournamentTeamCardComponent', () => {
  let fixture: ComponentFixture<TournamentTeamCardComponent>;
  let el: HTMLElement;

  /** A golfer's round on a track of two par-4 holes. */
  const round = (roundId: number, golferId: number, trackId: number, gross: number[]) =>
    ({
      round_id: roundId,
      golfer_id: golferId,
      golfer_name: `Golfer ${golferId}`,
      golfer_playing_handicap: golferId,
      course_name: 'Pine Hollow',
      track_id: trackId,
      tee_name: 'White',
      gross_score: gross[0] + gross[1],
      net_score: gross[0] + gross[1] - 1,
      holes: gross.map((g, i) => ({
        number: (trackId - 1) * 2 + i + 1,
        par: 4,
        gross_score: g,
        net_score: g - (i === 0 ? 1 : 0),
      })),
    }) as unknown as RoundData;
  const teamRound = (trackId: number, gross: (number | null)[]): TournamentTeamRound => ({
    team_id: 1,
    track_id: trackId,
    par: 8,
    holes: gross.map((g, i) => ({
      number: (trackId - 1) * 2 + i + 1,
      par: 4,
      gross_score: g,
      net_score: g === null ? null : g - 1,
    })),
    gross_score: gross.includes(null) ? null : (gross as number[]).reduce((a, b) => a + b, 0),
    net_score: null,
  });

  function render(
    info: Partial<TournamentInfo>,
    rounds: RoundData[],
    teams: TournamentTeamRound[],
  ) {
    TestBed.configureTestingModule({
      imports: [TournamentTeamCardComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(TournamentTeamCardComponent);
    fixture.componentRef.setInput('info', { bestball: 1, scramble: false, ...info });
    fixture.componentRef.setInput('rounds', rounds);
    fixture.componentRef.setInput('teamRounds', teams);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  const header = () =>
    Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent?.trim());
  const rows = () =>
    Array.from(el.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.children).map((cell) => cell.textContent?.trim()),
    );

  it("shows each golfer's holes on two nines, with Out and In, and the team's line", () => {
    render(
      {},
      [
        round(1, 7, 1, [3, 5]),
        round(2, 7, 2, [4, 4]),
        round(3, 8, 1, [4, 6]),
        round(4, 8, 2, [5, 4]),
      ],
      [teamRound(1, [3, 5]), teamRound(2, [4, null])],
    );
    expect(header()).toEqual(['Golfer', '1', '2', 'Out', '3', '4', 'In']);
    expect(rows()).toEqual([
      ['Par', '4', '4', '8', '4', '4', '8'],
      ['Golfer 7handicap 7', '3', '5', '8', '4', '4', '8'],
      ['Golfer 8handicap 8', '4', '6', '10', '5', '4', '9'],
      // A hole without a team score yet is blank, and so is its nine's total
      ['Best ball', '3', '5', '8', '4', '', ''],
    ]);
    const marks = el.querySelectorAll('tbody tr:nth-child(2) app-hole-score');
    expect(marks[0].classList).toContain('circle');
    expect(marks[1].classList).toContain('box');
  });

  it('switches to net', () => {
    render({}, [round(1, 7, 1, [3, 5])], [teamRound(1, [3, 5])]);
    Array.from(el.querySelectorAll<HTMLElement>('p-togglebutton'))
      .find((b) => b.textContent?.trim() === 'Net')!
      .click();
    fixture.detectChanges();
    expect(rows()[1]).toEqual(['Golfer 7handicap 7', '2', '5', '7']);
  });

  it("shows only the team's line for a scramble, whose round is listed for each golfer", () => {
    render(
      { scramble: true, bestball: 0 },
      [round(1, 7, 1, [3, 5]), { ...round(1, 8, 1, [3, 5]) }],
      [teamRound(1, [3, 5])],
    );
    expect(rows().map((r) => r[0])).toEqual(['Par', 'Scramble']);
  });
});
