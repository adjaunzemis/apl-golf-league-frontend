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
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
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
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';

/**
 * Season setup (#414): seasons and officers side by side on a laptop, tabs on a phone. League
 * dues aren't editable yet, so they don't show.
 */
@Component({
  selector: 'app-season-setup',
  templateUrl: './season-setup.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    TableSkeletonComponent,
    SectionErrorComponent,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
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
  readonly activeSeason = this.seasonsService.activeSeason;
  newSeasonYear: number | null = new Date().getFullYear() + 1;
  creatingSeason = false;

  readonly tabs: DashboardTab[] = [
    { value: 'seasons', label: 'Seasons' },
    { value: 'officers', label: 'Officers' },
  ];
  protected readonly compactTable = compactTable;

  /** The year in the New season field is already a season. */
  get seasonExists(): boolean {
    return this.seasons().some((season) => season.year === this.newSeasonYear);
  }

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
  /** Save was pressed, so the officer form shows what's missing. */
  officerTouched = false;
  savingOfficer = false;

  /** What the officer form still needs (the API requires a role and a name). */
  get officerErrors(): string[] {
    const errors: string[] = [];
    if (!this.newOfficer.golfer_id && !this.newOfficer.name?.trim()) {
      errors.push('Choose a golfer or enter a name.');
    }
    if (!this.newOfficer.role?.trim()) {
      errors.push('Enter a role.');
    }
    return errors;
  }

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
    const year = this.newSeasonYear;
    if (!year || this.seasonExists || this.creatingSeason) return;
    this.creatingSeason = true;
    this.seasonsService.createSeason(year).subscribe({
      next: () => {
        this.creatingSeason = false;
        this.cdr.markForCheck();
        this.notificationService.showSuccess('Success', `Season ${year} created`);
      },
      error: () => {
        this.creatingSeason = false;
        this.cdr.markForCheck(); // errorInterceptor has shown the error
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
        this.cdr.markForCheck(); // errorInterceptor has shown the error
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
    this.officerTouched = false;
    this.displayOfficerDialog = true;
  }

  showEditOfficerDialog(officer: Officer): void {
    this.editingOfficer = officer;
    this.newOfficer = { ...officer };
    this.officerTouched = false;
    this.displayOfficerDialog = true;
  }

  onSaveOfficer(): void {
    this.officerTouched = true;
    if (this.officerErrors.length > 0 || this.savingOfficer) {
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

    this.savingOfficer = true;
    if (this.editingOfficer && this.editingOfficer.id) {
      this.officersService.updateOfficer(this.editingOfficer.id, this.newOfficer).subscribe({
        next: () => {
          this.savingOfficer = false;
          this.cdr.markForCheck();
          this.notificationService.showSuccess('Success', 'Officer updated');
          this.displayOfficerDialog = false; // the service refreshes the list
        },
        error: () => {
          this.savingOfficer = false;
          this.cdr.markForCheck(); // errorInterceptor has shown the error
        },
      });
    } else {
      this.officersService.createOfficer(this.newOfficer as Officer).subscribe({
        next: () => {
          this.savingOfficer = false;
          this.cdr.markForCheck();
          this.notificationService.showSuccess('Success', 'Officer created');
          this.displayOfficerDialog = false; // the service refreshes the list
        },
        error: () => {
          this.savingOfficer = false;
          this.cdr.markForCheck(); // errorInterceptor has shown the error
        },
      });
    }
  }
}
