import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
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

import { GolfersService } from '../golfers.service';
import { GolferRegistrationService } from '../golfer-registration.service';
import { Golfer, GolferAffiliation } from '../../shared/golfer.model';
import { clickRowLink, compactTable } from 'src/app/shared/compact-table/compact-table';
import { DashboardComponent } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { TableSkeletonComponent } from '../../shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from '../../shared/section-error/section-error.component';

/**
 * The golfer list (#407): search by name and filter by affiliation, kept in the URL so they're
 * still there after opening a golfer and going back. A row opens the golfer's page; on a phone
 * it's a list of name, affiliation and index.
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
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class GolferSearchComponent implements OnInit {
  private readonly golfersService = inject(GolfersService);
  private readonly golferRegistration = inject(GolferRegistrationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  readonly allGolfers = this.golfersService.allGolfers;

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

  /** The golfers matching the filters, a copy the table can sort; `undefined` while loading. */
  readonly golfers = computed<Golfer[] | undefined>(() => {
    const golfers = this.allGolfers.value();
    const search = this.search().trim().toLowerCase();
    const affiliation = this.affiliation();
    return golfers?.filter(
      (golfer) =>
        (!search || golfer.name.toLowerCase().includes(search)) &&
        (!affiliation || golfer.affiliation === affiliation),
    );
  });

  readonly listTitle = computed(() => {
    const all = this.allGolfers.value()?.length;
    const shown = this.golfers()?.length;
    if (all === undefined || shown === undefined) {
      return 'Golfers';
    }
    return shown === all ? `${all} golfers` : `${shown} of ${all} golfers`;
  });

  ngOnInit(): void {
    this.golfersService.getAllGolfers();
  }

  setSearch(q: string): void {
    this.search.set(q);
    this.setParams({ q: q.trim() || null });
  }

  setAffiliation(affiliation: string | null): void {
    this.setParams({ affiliation: affiliation || null });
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
