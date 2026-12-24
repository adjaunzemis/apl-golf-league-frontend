import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { TeamRoundsComponent } from './team-rounds.component';
import { RoundData } from 'src/app/shared/round.model';

const round = (id: number, golferId: number, name: string, date: Date): RoundData =>
  ({
    round_id: id,
    golfer_id: golferId,
    golfer_name: name,
    date_played: date,
    golfer_playing_handicap: 5,
    course_name: 'Pine Hollow',
    track_name: 'Front',
    tee_name: 'White',
    tee_par: 36,
    gross_score: 40,
    net_score: 35,
    holes: Array.from({ length: 9 }, (_, i) => ({
      number: i + 1,
      par: 4,
      gross_score: i === 0 ? 3 : i === 1 ? 6 : 4,
      net_score: i === 0 ? 2 : 4,
    })),
  }) as unknown as RoundData;

describe('TeamRoundsComponent', () => {
  let fixture: ComponentFixture<TeamRoundsComponent>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(TeamRoundsComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('rounds', [
      round(1, 1, 'Alex Carter', new Date(2026, 4, 4)),
      round(2, 2, 'Blair Nguyen', new Date(2026, 5, 1)),
      round(3, 1, 'Alex Carter', new Date(2026, 5, 1)),
    ]);
    fixture.detectChanges();
  });

  const rows = () =>
    [...el.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td')].map((td) => td.textContent?.trim()),
    );

  it('lists rounds newest first, with every hole, the total and to par', () => {
    expect(rows().map((row) => row.slice(0, 2))).toEqual([
      ['6/1', 'Alex Carter'],
      ['6/1', 'Blair Nguyen'],
      ['5/4', 'Alex Carter'],
    ]);
    expect(rows()[0].slice(3)).toEqual(['3', '6', '4', '4', '4', '4', '4', '4', '4', '40', '+4']);
  });

  it('circles under par and boxes over par, shading two or more over', () => {
    const scores = el.querySelectorAll('tbody tr:first-child .score');
    expect(scores[0].classList).toContain('circle');
    expect(scores[1].classList).toContain('box');
    expect(scores[1].classList).toContain('crosshatch');
    expect(scores[2].className).toBe('score');
  });

  it('filters by golfer and switches to net', () => {
    fixture.componentInstance.golfer.set(2);
    fixture.componentInstance.scoringMode.set('net');
    fixture.detectChanges();
    expect(rows()).toHaveLength(1);
    expect(rows()[0].slice(1, 4)).toEqual(['Blair Nguyen', '5', '2']);
    expect(rows()[0].slice(-2)).toEqual(['35', '-1']);
    expect(el.querySelector('tbody .eagle')).not.toBeNull();
  });
});
