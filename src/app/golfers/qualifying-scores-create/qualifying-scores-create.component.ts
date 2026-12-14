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

import { CardModule } from 'primeng/card';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { MessageModule } from 'primeng/message';
import { TabsModule } from 'primeng/tabs';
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

@Component({
  selector: 'app-qualifying-scores-create',
  imports: [
    DecimalPipe,
    DatePipe,
    FormsModule,
    CardModule,
    SelectModule,
    ButtonModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
    MessageModule,
    TabsModule,
    DatePickerModule,
    InputTextModule,
    QualifyingRoundEntryComponent,
    SectionErrorComponent,
  ],
  templateUrl: './qualifying-scores-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './qualifying-scores-create.component.css',
})
export class QualifyingScoresCreateComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private golfersService = inject(GolfersService);
  private notificationService = inject(NotificationService);

  QualifyingScoreType = QualifyingScoreType;

  readonly allGolfers = this.golfersService.allGolfers;
  readonly golferOptions = computed(() => this.allGolfers.value() ?? []);
  selectedGolfer: Golfer | null = null;

  qualifyingScoreType: QualifyingScoreType = QualifyingScoreType.OFFICIAL_HANDICAP_INDEX;
  qualifyingScoreTypeOptions = [
    { label: 'Official Handicap Index', value: QualifyingScoreType.OFFICIAL_HANDICAP_INDEX },
    { label: 'Qualifying Round', value: QualifyingScoreType.QUALIFYING_ROUND },
  ];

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
    this.golfersService
      .postOfficialHandicapIndex({
        golfer_id: this.selectedGolfer.id,
        handicap_index: this.officialHandicapIndex,
        date_played: calendarDay(this.officialDatePlayed ?? new Date()),
        comment: this.officialComment || null,
      })
      .subscribe({
        next: () => this.onSaved(),
        error: () => this.cdr.markForCheck(), // errorInterceptor has shown the error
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
                this.cdr.markForCheck();
                // errorInterceptor has shown why; only this component knows the first round was saved
                this.notificationService.showWarning(
                  'Partly saved',
                  "The first qualifying round was saved, but the second wasn't. Add only the second round again.",
                  10000,
                );
              },
            });
        },
        error: () => {
          this.cdr.markForCheck(); // errorInterceptor has shown the error
        },
      });
  }

  private onSaved(): void {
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
    this.qualifyingScoreType = QualifyingScoreType.OFFICIAL_HANDICAP_INDEX;
    this.round1Data = null;
    this.round1Valid = false;
    this.round2Data = null;
    this.round2Valid = false;
  }
}
