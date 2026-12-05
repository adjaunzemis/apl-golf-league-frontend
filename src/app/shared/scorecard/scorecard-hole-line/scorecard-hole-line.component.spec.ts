import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScorecardHoleLineComponent } from './scorecard-hole-line.component';
import { HoleResultData } from '../../hole-result.model';

const hole = (number: number) => ({ hole_id: number, number, par: 4 }) as HoleResultData;

describe('ScorecardHoleLineComponent', () => {
  let fixture: ComponentFixture<ScorecardHoleLineComponent>;
  let el: HTMLElement;
  const numbers = () => [...el.querySelectorAll('td.hole')].map((td) => td.textContent?.trim());

  beforeEach(() => {
    fixture = TestBed.createComponent(ScorecardHoleLineComponent);
    fixture.componentRef.setInput('holeResultData', [hole(1), hole(2), hole(3)]);
    fixture.componentRef.setInput('showScoreModeButtons', false);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('numbers the holes of the round', () => {
    expect(numbers()).toEqual(['1', '2', '3']);
  });

  it('renumbers when the round changes', () => {
    fixture.componentRef.setInput('holeResultData', [hole(10), hole(11)]);
    fixture.detectChanges();
    expect(numbers()).toEqual(['10', '11']);
  });
});
