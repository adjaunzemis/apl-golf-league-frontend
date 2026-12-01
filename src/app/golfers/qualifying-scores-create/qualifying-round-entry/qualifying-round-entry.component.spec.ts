import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QualifyingRoundEntryComponent, RoundEntryData } from './qualifying-round-entry.component';

describe('QualifyingRoundEntryComponent', () => {
  let fixture: ComponentFixture<QualifyingRoundEntryComponent>;
  let component: QualifyingRoundEntryComponent;
  let statuses: { isValid: boolean; data: RoundEntryData | null }[];

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [QualifyingRoundEntryComponent] });
    fixture = TestBed.createComponent(QualifyingRoundEntryComponent);
    component = fixture.componentInstance;
    statuses = [];
    component.statusChange.subscribe((s) => statuses.push(s));
    fixture.detectChanges();
  });

  const fillValid = () => {
    component.roundForm.patchValue({
      course_name: 'Oak Hill',
      track_name: 'Front',
      tee_name: 'Blue',
      tee_gender: 'MENS',
      tee_rating: 35.5,
      tee_slope: 120,
    });
    component.holesControls.forEach((hole) => hole.setValue({ par: 4, score: 5 }));
  };

  it('has nine holes and starts invalid', () => {
    expect(component.holesControls.length).toBe(9);
    expect(component.roundForm.valid).toBe(false);
  });

  it('accepts a fully entered round', () => {
    fillValid();
    expect(component.roundForm.valid).toBe(true);
  });

  it.each([
    ['tee_slope', 54],
    ['tee_slope', 156],
    ['tee_rating', -1],
    ['course_name', ''],
    ['tee_gender', null],
  ])('rejects %s = %j', (field, value) => {
    fillValid();
    component.roundForm.get(field)!.setValue(value);
    expect(component.roundForm.valid).toBe(false);
  });

  it.each<[{ par: number; score: number | null }, string]>([
    [{ par: 2, score: 4 }, 'par below 3'],
    [{ par: 6, score: 4 }, 'par above 5'],
    [{ par: 4, score: 0 }, 'score below 1'],
    [{ par: 4, score: null }, 'missing score'],
  ])('rejects a hole with %j (%s)', (hole) => {
    fillValid();
    component.holesControls[3].setValue(hole);
    expect(component.roundForm.valid).toBe(false);
  });

  it('reports invalid until complete, then emits the round data', () => {
    component.roundForm.patchValue({ course_name: 'Oak Hill' });
    expect(statuses.at(-1)).toEqual({ isValid: false, data: null });

    fillValid();

    const last = statuses.at(-1)!;
    expect(last.isValid).toBe(true);
    expect(last.data).toEqual(
      expect.objectContaining({
        course_name: 'Oak Hill',
        tee_slope: 120,
        total_par: 36,
        total_score: 45,
      }),
    );
    expect(last.data!.holes).toHaveLength(9);
  });

  it('formats a hole score relative to par', () => {
    expect(component.formatScore(5, 4)).toBe('5 (+1)');
    expect(component.formatScore(4, 4)).toBe('4 (E)');
    expect(component.formatScore(3, 4)).toBe('3 (-1)');
    expect(component.formatScore(0, 4)).toBe('0');
  });
});
