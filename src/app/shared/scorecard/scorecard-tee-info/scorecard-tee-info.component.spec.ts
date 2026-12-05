import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScorecardTeeInfoComponent } from './scorecard-tee-info.component';
import { HoleResultData } from '../../hole-result.model';

const hole = (number: number, par: number, yardage: number) =>
  ({ hole_id: number, number, par, stroke_index: number, yardage }) as HoleResultData;

describe('ScorecardTeeInfoComponent', () => {
  let fixture: ComponentFixture<ScorecardTeeInfoComponent>;
  let el: HTMLElement;
  const rows = () => el.querySelectorAll('tr').length;
  const totalPar = () => el.querySelector('tr.par td.total')?.textContent?.trim();

  beforeEach(() => {
    fixture = TestBed.createComponent(ScorecardTeeInfoComponent);
    fixture.componentRef.setInput('holeResultData', [hole(1, 4, 350), hole(2, 3, 150)]);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('shows par per hole and the total', () => {
    expect(el.querySelectorAll('tr.par td.hole').length).toBe(2);
    expect(totalPar()).toBe('7');
  });

  it('updates the holes and totals when the round changes', () => {
    fixture.componentRef.setInput('holeResultData', [hole(10, 5, 500)]);
    fixture.detectChanges();
    expect(el.querySelectorAll('tr.par td.hole').length).toBe(1);
    expect(totalPar()).toBe('5');
  });

  it('starts from showDetails and toggles the details when the par row is clicked', () => {
    expect(rows()).toBe(1);

    fixture.componentRef.setInput('showDetails', true);
    fixture.detectChanges();
    expect(rows()).toBe(3);
    expect(el.querySelector('tr.yardage td.total')?.textContent?.trim()).toBe('500');

    (el.querySelector('tr.par') as HTMLElement).click();
    fixture.detectChanges();
    expect(rows()).toBe(1);
  });
});
