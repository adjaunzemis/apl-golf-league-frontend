import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import {
  PREVIEW_DELAY_MS,
  QualifyingRoundEntryComponent,
  RoundEntryData,
  qualifyingRoundInput,
} from './qualifying-round-entry.component';
import { GolfersService } from '../../golfers.service';
import { QualifyingRoundPreview } from 'src/app/shared/qualifying-score.model';

describe('QualifyingRoundEntryComponent', () => {
  let fixture: ComponentFixture<QualifyingRoundEntryComponent>;
  let component: QualifyingRoundEntryComponent;
  let statuses: { isValid: boolean; data: RoundEntryData | null }[];
  let golfersService: { previewQualifyingRound: ReturnType<typeof vi.fn> };

  /** The server's scoring of nine holes of par 4: a 10 on hole 1 counts as 9. */
  const preview: QualifyingRoundPreview = {
    golfer_id: 4,
    year: 2027,
    date_played: '2027-07-01T04:00:00Z',
    tee_par: 36,
    gross_score: 50,
    adjusted_gross_score: 49,
    score_differential: 12.6,
    holes: Array.from({ length: 9 }, (_, i) => ({
      number: i + 1,
      par: 4,
      gross_score: i === 0 ? 10 : 5,
      adjusted_gross_score: i === 0 ? 9 : 5,
      max_score: 9,
    })),
  };

  beforeEach(() => {
    vi.useFakeTimers();
    golfersService = { previewQualifyingRound: vi.fn(() => of(preview)) };
    TestBed.configureTestingModule({
      imports: [QualifyingRoundEntryComponent],
      providers: [{ provide: GolfersService, useValue: golfersService }],
    });
    fixture = TestBed.createComponent(QualifyingRoundEntryComponent);
    component = fixture.componentInstance;
    statuses = [];
    component.statusChange.subscribe((s) => statuses.push(s));
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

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
    expect(last.data).toEqual(expect.objectContaining({ course_name: 'Oak Hill', tee_slope: 120 }));
    expect(last.data!.holes).toHaveLength(9);
    expect(component.totalPar).toBe(36);
    expect(component.totalScore).toBe(45);
  });

  it('turns the entry into the round the server takes', () => {
    fillValid();
    component.roundForm.patchValue({ date_played: new Date(2027, 6, 1, 23, 30) });
    const input = qualifyingRoundInput(4, statuses.at(-1)!.data!);
    expect(input).toEqual(
      expect.objectContaining({
        golfer_id: 4,
        date_played: '2027-07-01', // the calendar day picked
        tee_gender: 'MENS',
        comment: null,
      }),
    );
    expect(input.holes[0]).toEqual({ par: 4, gross_score: 5 });
  });

  describe('scored by the server (#362)', () => {
    const pickGolfer = () => {
      fixture.componentRef.setInput('golferId', 4);
      fixture.detectChanges();
    };

    it('waits for a golfer and a complete round', () => {
      fillValid();
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      expect(golfersService.previewQualifyingRound).not.toHaveBeenCalled();

      pickGolfer();
      component.holesControls[0].setValue({ par: 4, score: null });
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      expect(golfersService.previewQualifyingRound).not.toHaveBeenCalled();
      expect(component.preview()).toBeNull();
    });

    it('shows the adjusted scores and differential once typing pauses', () => {
      pickGolfer();
      fillValid();
      component.holesControls[0].setValue({ par: 4, score: 10 });
      expect(golfersService.previewQualifyingRound).not.toHaveBeenCalled();

      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      expect(golfersService.previewQualifyingRound).toHaveBeenCalledTimes(1);
      expect(golfersService.previewQualifyingRound.mock.calls[0][0].holes[0]).toEqual({
        par: 4,
        gross_score: 10,
      });

      fixture.detectChanges();
      expect(component.isAdjusted(0)).toBe(true);
      expect(component.isAdjusted(1)).toBe(false);
      expect(component.isTotalAdjusted).toBe(true);
      expect(fixture.nativeElement.textContent).toContain('12.6');
    });

    it('clears the score when the round becomes incomplete', () => {
      pickGolfer();
      fillValid();
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      expect(component.preview()).toBe(preview);

      component.roundForm.patchValue({ tee_slope: null });
      expect(component.preview()).toBeNull();
    });

    it("shows an error with Retry when the server can't score it", () => {
      golfersService.previewQualifyingRound.mockReturnValueOnce(throwError(() => new Error()));
      pickGolfer();
      fillValid();
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      fixture.detectChanges();
      const alert = fixture.nativeElement.querySelector('[role="alert"]');
      expect(alert.textContent).toContain("Couldn't score this round");

      (alert.querySelector('button') as HTMLButtonElement).click();
      vi.advanceTimersByTime(PREVIEW_DELAY_MS);
      expect(component.previewError()).toBe(false);
      expect(component.preview()).toBe(preview);
    });
  });

  it('formats a hole score relative to par', () => {
    expect(component.formatScore(5, 4)).toBe('5 (+1)');
    expect(component.formatScore(4, 4)).toBe('4 (E)');
    expect(component.formatScore(3, 4)).toBe('3 (-1)');
    expect(component.formatScore(0, 4)).toBe('0');
  });
});
