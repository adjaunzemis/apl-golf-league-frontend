import { TestBed } from '@angular/core/testing';

import { TournamentInfoComponent } from './tournament-info.component';
import { TournamentInfo } from 'src/app/shared/tournament.model';

const info = {
  id: 1,
  year: 2026,
  name: 'Spring Classic',
  shotgun: false,
  strokeplay: false,
  bestball: 0,
  scramble: false,
  shamble: false,
  ryder_cup: false,
  individual: false,
  chachacha: false,
} as TournamentInfo;

describe('TournamentInfoComponent', () => {
  function scoringModes(overrides: Partial<TournamentInfo>): string {
    const fixture = TestBed.createComponent(TournamentInfoComponent);
    fixture.componentRef.setInput('info', { ...info, ...overrides });
    return fixture.componentInstance.getScoringModes();
  }

  it('says Shotgun only for a shotgun start', () => {
    expect(scoringModes({ shotgun: true, bestball: 1 })).toBe('Shotgun, Best Ball');
    expect(scoringModes({ scramble: true })).toBe('Scramble');
    expect(scoringModes({ shotgun: true, scramble: true })).toBe('Shotgun, Scramble');
  });

  it('counts best balls above one', () => {
    expect(scoringModes({ bestball: 2 })).toBe('Best Ball (2)');
  });
});
