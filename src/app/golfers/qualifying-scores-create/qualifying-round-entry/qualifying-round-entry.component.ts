import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  input,
  output,
  ChangeDetectorRef,
  effect,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { DecimalPipe } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';

import { GolfersService } from '../../golfers.service';
import {
  QualifyingHolePreview,
  QualifyingRoundInput,
  QualifyingRoundPreview,
  calendarDay,
} from '../../../shared/qualifying-score.model';
import { SectionErrorComponent } from '../../../shared/section-error/section-error.component';

/** How long to wait after an entry changes before asking the server to score the round. */
export const PREVIEW_DELAY_MS = 300;

export interface RoundEntryData {
  date_played: Date;
  course_name: string;
  track_name: string;
  tee_name: string;
  tee_gender: string;
  tee_rating: number;
  tee_slope: number;
  comment: string;
  holes: { par: number; score: number }[];
}

/** The round as the server takes it, for the golfer. */
export function qualifyingRoundInput(
  golferId: number,
  round: RoundEntryData,
): QualifyingRoundInput {
  return {
    golfer_id: golferId,
    date_played: calendarDay(round.date_played),
    course_name: round.course_name,
    track_name: round.track_name,
    tee_name: round.tee_name,
    tee_gender: round.tee_gender,
    tee_rating: round.tee_rating,
    tee_slope: round.tee_slope,
    holes: round.holes.map((h) => ({ par: h.par, gross_score: h.score })),
    comment: round.comment || null,
  };
}

@Component({
  selector: 'app-qualifying-round-entry',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    DatePickerModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    SectionErrorComponent,
  ],
  templateUrl: './qualifying-round-entry.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QualifyingRoundEntryComponent implements OnInit {
  /** A score cut to the most allowed on the hole. */
  protected readonly ADJUSTED = 'font-semibold text-orange-700 dark:text-orange-400';

  private cdr = inject(ChangeDetectorRef);
  private golfersService = inject(GolfersService);
  readonly instanceId = input('round-1');
  /** The golfer the round is for: the server scores it once one is picked. */
  readonly golferId = input<number | null>(null);

  /** The server's scoring of the round as entered: adjusted scores and differential (#362). */
  readonly preview = signal<QualifyingRoundPreview | null>(null);
  readonly previewError = signal(false);
  private readonly previewRequests = new Subject<QualifyingRoundInput | null>();

  readonly statusChange = output<{
    isValid: boolean;
    data: RoundEntryData | null;
  }>();

  private fb = inject(FormBuilder);
  roundForm: FormGroup;

  genderOptions = [
    { label: 'Men', value: 'MENS' },
    { label: 'Ladies', value: 'LADIES' },
  ];

  constructor() {
    this.roundForm = this.fb.group({
      date_played: [new Date(), Validators.required],
      course_name: ['', Validators.required],
      track_name: ['', Validators.required],
      tee_name: ['', Validators.required],
      tee_gender: [null, Validators.required],
      tee_rating: [null, [Validators.required, Validators.min(0)]],
      tee_slope: [null, [Validators.required, Validators.min(55), Validators.max(155)]],
      comment: [''],
      holes: this.fb.array([]),
    });

    this.previewRequests
      .pipe(
        debounceTime(PREVIEW_DELAY_MS),
        switchMap((round) =>
          round
            ? this.golfersService.previewQualifyingRound(round).pipe(
                map((preview) => ({ preview, error: false })),
                catchError(() => of({ preview: null, error: true })),
              )
            : of({ preview: null, error: false }),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ preview, error }) => {
        this.preview.set(preview);
        this.previewError.set(error);
      });

    // A newly picked golfer: score the round for them
    effect(() => {
      this.golferId();
      this.requestPreview();
    });
  }

  /** Asks the server to score the round once it's complete; clears the last score until then. */
  requestPreview(): void {
    const golferId = this.golferId();
    if (golferId === null || !this.roundForm.valid) {
      this.preview.set(null);
      this.previewRequests.next(null);
      return;
    }
    this.previewRequests.next(qualifyingRoundInput(golferId, this.roundForm.value));
  }

  ngOnInit(): void {
    const holesArray = this.roundForm.get('holes') as FormArray;
    for (let i = 0; i < 9; i++) {
      holesArray.push(
        this.fb.group({
          par: [null, [Validators.required, Validators.min(3), Validators.max(5)]],
          score: [null, [Validators.required, Validators.min(1)]],
        }),
      );
    }

    this.roundForm.statusChanges.subscribe(() => {
      this.cdr.markForCheck();
      this.emitStatus();
    });
    this.roundForm.valueChanges.subscribe(() => this.requestPreview());
  }

  get holesControls() {
    return (this.roundForm.get('holes') as FormArray).controls as FormGroup[];
  }

  get totalPar(): number {
    const holes = this.roundForm.get('holes')?.value as { par: number }[];
    return holes.reduce((sum, h) => sum + (h.par || 0), 0);
  }

  get totalScore(): number {
    const holes = this.roundForm.get('holes')?.value as { score: number }[];
    return holes.reduce((sum, h) => sum + (h.score || 0), 0);
  }

  /** "Total 51, adjusted 50" above the narrow hole grid; the adjusted score once it's scored. */
  get totalLine(): string {
    const total = `Total ${this.totalScore || '–'}`;
    const preview = this.preview();
    return preview ? `${total}, adjusted ${preview.adjusted_gross_score}` : total;
  }

  /** The server's scoring of hole `index`, once the round is complete. */
  previewHole(index: number): QualifyingHolePreview | undefined {
    return this.preview()?.holes[index];
  }

  get isTotalAdjusted(): boolean {
    const preview = this.preview();
    return !!preview && preview.adjusted_gross_score < preview.gross_score;
  }

  isAdjusted(index: number): boolean {
    const hole = this.previewHole(index);
    return !!hole && hole.adjusted_gross_score < hole.gross_score;
  }

  private emitStatus(): void {
    if (this.roundForm.valid) {
      this.statusChange.emit({ isValid: true, data: this.roundForm.value as RoundEntryData });
    } else {
      this.statusChange.emit({ isValid: false, data: null });
    }
  }
}
