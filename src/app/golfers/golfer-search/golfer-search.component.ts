import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { DatePipe, DecimalPipe, LowerCasePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonDirective, ButtonLabel } from 'primeng/button';
import { DialogService } from 'primeng/dynamicdialog';
import { InputText } from 'primeng/inputtext';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';

import { GolfersService } from '../golfers.service';
import { GolferRegistrationService } from '../golfer-registration.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { Season } from '../../shared/season.model';
import { SeasonsService } from '../../seasons/seasons.service';
import { clickRowLink, compactTable } from 'src/app/shared/compact-table/compact-table';
import { DashboardComponent } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { TableSkeletonComponent } from '../../shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from '../../shared/section-error/section-error.component';

/**
 * The golfer list (#407): search by name and filter by season, status and affiliation, kept in the
 * URL so they're still there after opening a golfer and going back. A row opens the golfer's page;
 * on a phone it's a list of name, affiliation and index, with a tag on inactive golfers.
 */
@Component({
  selector: 'app-golfer-search',
  templateUrl: './golfer-search.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DialogService, GolferRegistrationService],
  imports: [
    DatePipe,
    DecimalPipe,
    LowerCasePipe,
    FormsModule,
    RouterLink,
    ButtonDirective,
    ButtonLabel,
    InputText,
    Select,
    TableModule,
    Tag,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class GolferSearchComponent {
  private readonly golfersService = inject(GolfersService);
  private readonly golferRegistration = inject(GolferRegistrationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly seasonsService = inject(SeasonsService);

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  readonly allGolfers = this.golfersService.allGolfers;
  readonly seasons = this.seasonsService.seasons;

  readonly statuses = [
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];

  readonly affiliations = Object.values(GolferAffiliation).map((value) => ({
    label: value,
    value,
  }));

  private readonly params = toSignal(this.route.queryParamMap);
  /**
   * The name search. It starts from the URL (`q`) and writes back to it, but keeps its own text
   * so fast typing isn't overwritten by a navigation that lands a keystroke late.
   */
  readonly search = signal(this.route.snapshot.queryParamMap.get('q') ?? '');
  /** The affiliation filter, from the URL; undefined for all. */
  readonly affiliation = computed(() => this.params()?.get('affiliation') ?? undefined);
  /** The status filter, from the URL: 'active', 'inactive', or undefined for all. */
  readonly status = computed(() => this.params()?.get('status') ?? undefined);
  /** The season in the URL (`year`); undefined for the active season. */
  private readonly yearFromUrl = computed(() => Number(this.params()?.get('year')) || undefined);
  /** The season whose status shows: the URL's, or the active one. */
  readonly selectedSeason = computed<Season | undefined>(() => {
    const seasons = this.seasons.value();
    const year = this.yearFromUrl();
    return seasons?.find((s) => s.year === year) ?? this.seasonsService.activeSeason();
  });
  readonly year = computed(() => this.yearFromUrl() ?? this.selectedSeason()?.year);
  /** Whether the API says who's active (backend #485); until it does, there's no status. */
  readonly hasStatus = computed(
    () => !!this.allGolfers.value()?.some((golfer) => golfer.active !== undefined),
  );

  /** The golfers matching the filters, a copy the table can sort; `undefined` while loading. */
  readonly golfers = computed<Golfer[] | undefined>(() => {
    const golfers = this.allGolfers.value();
    const search = this.search().trim().toLowerCase();
    const affiliation = this.affiliation();
    const status = this.hasStatus() ? this.status() : undefined;
    return golfers?.filter(
      (golfer) =>
        (!search || golfer.name.toLowerCase().includes(search)) &&
        (!affiliation || golfer.affiliation === affiliation) &&
        (!status || !!golfer.active === (status === 'active')),
    );
  });

  readonly listTitle = computed(() => {
    const all = this.allGolfers.value()?.length;
    const shown = this.golfers()?.length;
    if (all === undefined || shown === undefined) {
      return 'Golfers';
    }
    if (shown !== all) {
      return `${shown} of ${all} golfers`;
    }
    const active = this.allGolfers.value()?.filter((golfer) => golfer.active).length;
    const year = this.year();
    return this.hasStatus() && year
      ? `${all} golfers, ${active} active in ${year}`
      : `${all} golfers`;
  });

  constructor() {
    this.seasonsService.getSeasons();
    // The list loads straight away, for the URL's season or else the active one, and again when
    // the season changes (not when only the search or another filter does).
    effect(() => {
      const year = this.yearFromUrl();
      untracked(() => this.golfersService.getAllGolfers(year));
    });
  }

  setSearch(q: string): void {
    this.search.set(q);
    this.setParams({ q: q.trim() || null });
  }

  setAffiliation(affiliation: string | null): void {
    this.setParams({ affiliation: affiliation || null });
  }

  setStatus(status: string | null): void {
    this.setParams({ status: status || null });
  }

  /** The active season isn't put in the URL, so the list follows it to next year. */
  selectSeason(season: Season | null): void {
    this.setParams({ year: season && !season.is_active ? String(season.year) : null });
  }

  registerGolfer(): void {
    void this.golferRegistration.open();
  }

  /** Filters go in the URL without adding history, so Back leaves the page. */
  private setParams(queryParams: Record<string, string | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
