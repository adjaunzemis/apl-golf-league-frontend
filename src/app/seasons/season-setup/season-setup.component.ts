import {
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
  effect,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SeasonsService } from '../seasons.service';
import { Season } from '../../shared/season.model';
import { NotificationService } from '../../notifications/notification.service';

import { OfficersService } from '../../officers/officers.service';
import { Committee, Officer } from '../../shared/officer.model';
import { GolfersService } from '../../golfers/golfers.service';
import { TableSkeletonComponent } from '../../shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-season-setup',
  templateUrl: './season-setup.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrencyPipe,
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    CardModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TabsModule,
    TagModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class SeasonSetupComponent implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  private seasonsService = inject(SeasonsService);
  /** The season list, from SeasonsService; refreshed in place after a create or activate. */
  readonly seasonList = this.seasonsService.seasons;
  /** Seasons for the table and year picker, newest first. */
  readonly seasons = computed(() =>
    [...(this.seasonList.value() ?? [])].sort((a, b) => b.year - a.year),
  );
  newSeasonYear: number = new Date().getFullYear() + 1;

  // Officer Management
  /** The year whose officers are shown: the active season's until another is picked. */
  readonly selectedYearForOfficers = linkedSignal<Season[], number | undefined>({
    source: this.seasons,
    computation: (seasons, previous) =>
      previous?.value ?? (seasons.find((s) => s.is_active) ?? seasons[0])?.year,
  });
  committees = Object.values(Committee);
  displayOfficerDialog = false;
  editingOfficer: Officer | null = null;
  newOfficer: Partial<Officer> = {};

  // Stub for League Dues
  leagueDues = [
    { type: 'Regular', amount: 50 },
    { type: 'Senior', amount: 30 },
  ];

  private officersService = inject(OfficersService);
  /** The selected year's officers, from OfficersService. */
  readonly officerList = this.officersService.officers;
  /** Set once this page has asked for a year, so another page's officers never show. */
  private readonly officersRequested = signal(false);
  readonly officers = computed(() =>
    this.officersRequested() ? (this.officerList.value() ?? []) : [],
  );
  readonly loadingOfficers = computed(
    () => !this.officersRequested() || this.officerList.loading(),
  );
  private golfersService = inject(GolfersService);
  /** Golfers to link an officer to. */
  readonly golfers = computed(() => this.golfersService.allGolfers.value() ?? []);
  private notificationService = inject(NotificationService);

  constructor() {
    // Show the selected year's officers: the active season's once the list loads, then each pick.
    effect(() => {
      const year = this.selectedYearForOfficers();
      if (year) {
        untracked(() => this.loadOfficers(year));
      }
    });
  }

  ngOnInit(): void {
    this.seasonsService.getSeasons();
    this.golfersService.getAllGolfers();
  }

  private loadOfficers(year: number): void {
    this.officersService.getOfficersList(year);
    this.officersRequested.set(true);
  }

  onCreateSeason(): void {
    if (!this.newSeasonYear) return;
    this.seasonsService.createSeason(this.newSeasonYear).subscribe({
      next: () => {
        this.cdr.markForCheck();
        this.notificationService.showSuccess('Success', `Season ${this.newSeasonYear} created`);
      },
      error: (err) => {
        this.cdr.markForCheck();
        this.notificationService.showError('Error', err.error?.detail || 'Failed to create season');
      },
    });
  }

  onSetActiveSeason(year: number): void {
    this.seasonsService.setActiveSeason(year).subscribe({
      next: () => {
        this.cdr.markForCheck();
        this.notificationService.showSuccess('Success', `Season ${year} is now active`);
      },
      error: () => {
        this.cdr.markForCheck();
        this.notificationService.showError('Error', 'Failed to set active season');
      },
    });
  }

  // Officer methods
  showAddOfficerDialog(): void {
    this.editingOfficer = null;
    this.newOfficer = {
      year: this.selectedYearForOfficers(),
      committee: Committee.LEAGUE,
    };
    this.displayOfficerDialog = true;
  }

  showEditOfficerDialog(officer: Officer): void {
    this.editingOfficer = officer;
    this.newOfficer = { ...officer };
    this.displayOfficerDialog = true;
  }

  onSaveOfficer(): void {
    if (!this.newOfficer.role || (!this.newOfficer.name && !this.newOfficer.golfer_id)) {
      this.notificationService.showError('Error', 'Please fill in required fields');
      return;
    }

    if (this.newOfficer.golfer_id) {
      const golfer = this.golfers().find((g) => g.id === this.newOfficer.golfer_id);
      if (golfer) {
        this.newOfficer.name = golfer.name;
        this.newOfficer.email = golfer.email;
        this.newOfficer.phone = golfer.phone;
      }
    }

    if (this.editingOfficer && this.editingOfficer.id) {
      this.officersService.updateOfficer(this.editingOfficer.id, this.newOfficer).subscribe({
        next: () => {
          this.cdr.markForCheck();
          this.notificationService.showSuccess('Success', 'Officer updated');
          this.displayOfficerDialog = false; // the service refreshes the list
        },
        error: (err) => {
          this.cdr.markForCheck();
          this.notificationService.showError(
            'Error',
            err.error?.detail || 'Failed to update officer',
          );
        },
      });
    } else {
      this.officersService.createOfficer(this.newOfficer as Officer).subscribe({
        next: () => {
          this.cdr.markForCheck();
          this.notificationService.showSuccess('Success', 'Officer created');
          this.displayOfficerDialog = false; // the service refreshes the list
        },
        error: (err) => {
          this.cdr.markForCheck();
          this.notificationService.showError(
            'Error',
            err.error?.detail || 'Failed to create officer',
          );
        },
      });
    }
  }
}
