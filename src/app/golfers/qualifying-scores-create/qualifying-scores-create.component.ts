import {
  Component,
  inject,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
} from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';

import { GolfersService } from '../golfers.service';
import { Golfer } from '../../shared/golfer.model';
import { QualifyingScoreType, calendarDay } from '../../shared/qualifying-score.model';
import { NotificationService } from '../../notifications/notification.service';
import {
  QualifyingRoundEntryComponent,
  RoundEntryData,
  qualifyingRoundInput,
} from './qualifying-round-entry/qualifying-round-entry.component';
import { SectionErrorComponent } from '../../shared/section-error/section-error.component';
import { DashboardComponent, DashboardTab } from '../../shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from '../../shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from '../../shared/dashboard/page-header.component';
import { PanelComponent } from '../../shared/dashboard/panel.component';

/** Phone tabs for the two rounds; the other views are one panel. */
const ROUND_TABS: DashboardTab[] = [
  { value: 'round-1', label: 'Round 1' },
  { value: 'round-2', label: 'Round 2' },
];
const NO_TABS: DashboardTab[] = [];

@Component({
  selector: 'app-qualifying-scores-create',
  imports: [
    DecimalPipe,
    DatePipe,
    FormsModule,
    SelectModule,
    SelectButtonModule,
    ButtonModule,
    InputNumberModule,
    DatePickerModule,
    InputTextModule,
    QualifyingRoundEntryComponent,
    SectionErrorComponent,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
  ],
  templateUrl: './qualifying-scores-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QualifyingScoresCreateComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private golfersService = inject(GolfersService);
  private notificationService = inject(NotificationService);

  QualifyingScoreType = QualifyingScoreType;

  readonly allGolfers = this.golfersService.allGolfers;
  readonly golferOptions = computed(() => this.allGolfers.value() ?? []);
  selectedGolfer: Golfer | null = null;

  qualifyingScoreType: QualifyingScoreType = QualifyingScoreType.QUALIFYING_ROUND;
  qualifyingScoreTypeOptions = [
    { label: 'Two rounds', value: QualifyingScoreType.QUALIFYING_ROUND },
    { label: 'Official index', value: QualifyingScoreType.OFFICIAL_HANDICAP_INDEX },
  ];
  /** While a submit is in flight. */
  submitting = false;

  officialHandicapIndex: number | null = null;
  officialDatePlayed: Date | null = new Date();
  officialComment = '';

  // Qualifying Round Data
  round1Data: RoundEntryData | null = null;
  round1Valid = false;
  round2Data: RoundEntryData | null = null;
  round2Valid = false;

  ngOnInit(): void {
    this.golfersService.getAllGolfers();
  }

  get hasHandicap(): boolean {
    return (
      this.selectedGolfer?.handicap_index !== undefined &&
      this.selectedGolfer?.handicap_index !== null
    );
  }

  onRound1StatusChange(event: { isValid: boolean; data: RoundEntryData | null }): void {
    this.round1Valid = event.isValid;
    this.round1Data = event.data;
  }

  onRound2StatusChange(event: { isValid: boolean; data: RoundEntryData | null }): void {
    this.round2Valid = event.isValid;
    this.round2Data = event.data;
  }

  get isQualifyingRoundValid(): boolean {
    return this.round1Valid && this.round2Valid;
  }

  /** A new golfer or score type shows fresh round entries, so forget the old ones' status. */
  resetRounds(): void {
    this.round1Data = null;
    this.round1Valid = false;
    this.round2Data = null;
    this.round2Valid = false;
  }

  /** A golfer is picked who has no index yet. */
  get canAddScores(): boolean {
    return this.selectedGolfer !== null && !this.hasHandicap;
  }

  get tabs(): DashboardTab[] {
    return this.canAddScores && this.qualifyingScoreType === QualifyingScoreType.QUALIFYING_ROUND
      ? ROUND_TABS
      : NO_TABS;
  }

  /** How far the two rounds are, next to Submit. */
  get roundsStatus(): string {
    if (this.isQualifyingRoundValid) return 'Both rounds complete';
    if (this.round1Valid) return 'Round 1 complete';
    if (this.round2Valid) return 'Round 2 complete';
    return 'Enter both rounds';
  }

  get canSubmit(): boolean {
    if (!this.canAddScores || this.submitting) return false;
    return this.qualifyingScoreType === QualifyingScoreType.OFFICIAL_HANDICAP_INDEX
      ? this.officialHandicapIndex !== null && this.officialDatePlayed !== null
      : this.isQualifyingRoundValid;
  }

  onSubmit(): void {
    if (!this.selectedGolfer) return;

    if (this.qualifyingScoreType === QualifyingScoreType.OFFICIAL_HANDICAP_INDEX) {
      this.submitOfficialHandicapIndex();
    } else if (this.qualifyingScoreType === QualifyingScoreType.QUALIFYING_ROUND) {
      this.submitQualifyingRounds();
    }
  }

  /** One request: the server stores the index as two half scores, dated midnight Eastern. */
  private submitOfficialHandicapIndex(): void {
    if (this.officialHandicapIndex === null || !this.selectedGolfer) return;
    this.submitting = true;
    this.golfersService
      .postOfficialHandicapIndex({
        golfer_id: this.selectedGolfer.id,
        handicap_index: this.officialHandicapIndex,
        date_played: calendarDay(this.officialDatePlayed ?? new Date()),
        comment: this.officialComment || null,
      })
      .subscribe({
        next: () => this.onSaved(),
        error: () => this.onFailed(), // errorInterceptor has shown the error
      });
  }

  /** The rounds as played: the server computes the adjusted scores and differentials. */
  private submitQualifyingRounds(): void {
    if (
      !this.isQualifyingRoundValid ||
      !this.selectedGolfer ||
      !this.round1Data ||
      !this.round2Data
    )
      return;

    const golferId = this.selectedGolfer.id;
    this.submitting = true;
    this.golfersService
      .postQualifyingRound(qualifyingRoundInput(golferId, this.round1Data))
      .subscribe({
        next: () => {
          this.cdr.markForCheck();
          this.golfersService
            .postQualifyingRound(qualifyingRoundInput(golferId, this.round2Data!))
            .subscribe({
              next: () => this.onSaved(),
              error: () => {
                this.onFailed();
                // errorInterceptor has shown why; only this component knows the first round was saved
                this.notificationService.showWarning(
                  'Partly saved',
                  "The first qualifying round was saved, but the second wasn't. Add only the second round again.",
                  10000,
                );
              },
            });
        },
        error: () => this.onFailed(), // errorInterceptor has shown the error
      });
  }

  private onFailed(): void {
    this.submitting = false;
    this.cdr.markForCheck();
  }

  private onSaved(): void {
    this.submitting = false;
    this.cdr.markForCheck();
    this.notificationService.showSuccess(
      'Success',
      `Successfully added qualifying scores for ${this.selectedGolfer?.name}`,
    );
    this.clearForm();
    this.golfersService.getAllGolfers(); // Refresh to update handicap index
  }

  clearForm(): void {
    this.selectedGolfer = null;
    this.officialHandicapIndex = null;
    this.officialDatePlayed = new Date();
    this.officialComment = '';
    this.qualifyingScoreType = QualifyingScoreType.QUALIFYING_ROUND;
    this.resetRounds();
  }
}
