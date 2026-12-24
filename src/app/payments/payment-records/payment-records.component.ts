import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { Observable } from 'rxjs';

import { PaymentsService } from '../payments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { TournamentsService } from '../../tournaments/tournaments.service';
import { LeagueDuesPaymentData, TournamentEntryFeePaymentData } from '../../shared/payment.model';
import { Season } from '../../shared/season.model';
import { DashboardComponent } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { LoggerService } from 'src/app/shared/logger.service';
import { PaymentEditDialogComponent } from './payment-edit-dialog.component';
import { EmailUnpaidDialogComponent } from './email-unpaid-dialog.component';
import {
  PAYMENT_KINDS,
  PaymentKind,
  PaymentRecord,
  STATUS_FILTERS,
  StatusFilter,
  amountOwed,
  defaultTournament,
  filterPayments,
  paymentKind,
  paymentTotals,
  reminderEmail,
  unpaidGolfers,
} from './payment-records';

/**
 * League dues and tournament entry fee records on one page (#413), switched by `?type=dues|fees`.
 * Totals in the header, search and a status filter, a table on wide screens and a list on
 * phones; editing a payment opens a dialog. `/dues-payments` and `/fee-payments` redirect here.
 */
@Component({
  selector: 'app-payment-records',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrencyPipe,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    SelectButtonModule,
    TableModule,
    TagModule,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    TableSkeletonComponent,
    CardListSkeletonComponent,
    SectionErrorComponent,
    PaymentEditDialogComponent,
    EmailUnpaidDialogComponent,
  ],
  templateUrl: './payment-records.component.html',
})
export class PaymentRecordsComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentsService = inject(PaymentsService);
  private readonly seasonsService = inject(SeasonsService);
  private readonly tournamentsService = inject(TournamentsService);
  private readonly messageService = inject(MessageService);
  private readonly log = inject(LoggerService).scoped('PaymentRecordsComponent');

  protected readonly compactTable = compactTable;
  protected readonly kinds = PAYMENT_KINDS;
  protected readonly statusFilters = STATUS_FILTERS;
  protected readonly amountOwed = amountOwed;

  private readonly params = toSignal(this.route.queryParamMap);
  readonly kind = computed<PaymentKind>(() => paymentKind(this.params()?.get('type')));

  readonly seasonList = this.seasonsService.seasons;
  /** Seasons for the picker, newest first. */
  readonly seasons = computed(() =>
    [...(this.seasonList.value() ?? [])].sort((a, b) => b.year - a.year),
  );
  /** The active season until another is picked. */
  readonly selectedSeason = linkedSignal<Season | undefined>(() =>
    this.seasonsService.activeSeason(),
  );

  readonly tournamentList = this.tournamentsService.list;
  /** The year whose tournaments this page asked for, so another page's list never shows. */
  private readonly tournamentsFor = signal<number | undefined>(undefined);
  /** The selected season's tournaments; `undefined` until they're in. */
  readonly tournaments = computed(() => {
    const year = this.selectedSeason()?.year;
    return year !== undefined && this.tournamentsFor() === year
      ? this.tournamentList.value()
      : undefined;
  });
  /** The latest tournament played, until another is picked. */
  readonly selectedTournamentId = linkedSignal<number | undefined>(() => {
    const tournaments = this.tournaments();
    return tournaments ? defaultTournament(tournaments, new Date())?.id : undefined;
  });
  readonly selectedTournament = computed(() =>
    this.tournaments()?.find((t) => t.id === this.selectedTournamentId()),
  );

  /** Which list to show: `dues:2026` or `fees:<tournament id>`; `undefined` until it's known. */
  private readonly listKey = computed(() => {
    if (this.kind() === 'dues') {
      const year = this.selectedSeason()?.year;
      return year !== undefined ? `dues:${year}` : undefined;
    }
    const id = this.selectedTournamentId();
    return id !== undefined ? `fees:${id}` : undefined;
  });
  /** The list this page last asked for. */
  private readonly requestedKey = signal<string | undefined>(undefined);

  readonly paymentList = computed(() =>
    this.kind() === 'dues'
      ? this.paymentsService.leagueDuesPayments
      : this.paymentsService.tournamentEntryFeePayments,
  );
  /** The rows shown: a copy of the list this page asked for, updated as payments are saved. */
  readonly payments = linkedSignal<PaymentRecord[] | undefined>(() => {
    const key = this.listKey();
    const value = this.paymentList().value();
    return key && key === this.requestedKey() && value ? [...value] : undefined;
  });

  readonly search = signal('');
  readonly status = signal<StatusFilter>('all');
  readonly visible = computed(() =>
    filterPayments(this.payments() ?? [], this.search(), this.status()).sort((a, b) =>
      a.golfer_name.localeCompare(b.golfer_name),
    ),
  );
  readonly totals = computed(() => {
    const payments = this.payments();
    return payments ? paymentTotals(payments) : undefined;
  });

  /**
   * The list's title, with how many it shows (#209): "League dues (40)", or "League dues (12 of
   * 40)" when searched or filtered.
   */
  readonly listTitle = computed(() => {
    const name =
      this.kind() === 'dues'
        ? 'League dues'
        : this.selectedTournament()
          ? `${this.selectedTournament()?.name} entry fees`
          : 'Entry fees';
    const all = this.payments()?.length;
    if (all === undefined) {
      return name;
    }
    const shown = this.visible().length;
    return shown === all ? `${name} (${all})` : `${name} (${shown} of ${all})`;
  });

  /** What failed for the list, with its retry; the first failure wins. */
  readonly loadError = computed(() => {
    if (this.seasonList.error()) {
      return { message: "Couldn't load seasons", retry: () => this.seasonList.retry() };
    }
    if (this.kind() === 'fees' && this.tournamentList.error()) {
      return { message: "Couldn't load tournaments", retry: () => this.tournamentList.retry() };
    }
    if (this.requestedKey() && this.paymentList().error()) {
      return { message: "Couldn't load payments", retry: () => this.paymentList().retry() };
    }
    return undefined;
  });
  /** A season with no tournaments has no entry fees to show. */
  readonly noTournaments = computed(
    () => this.kind() === 'fees' && this.tournaments()?.length === 0,
  );

  readonly editing = signal<PaymentRecord | null>(null);
  readonly saving = signal(false);
  readonly emailOpen = signal(false);
  readonly unpaid = computed(() => unpaidGolfers(this.payments() ?? []));

  constructor() {
    this.seasonsService.getSeasons();

    // Entry fees need the season's tournaments first
    effect(() => {
      const year = this.selectedSeason()?.year;
      if (this.kind() === 'fees' && year !== undefined && untracked(this.tournamentsFor) !== year) {
        untracked(() => {
          this.tournamentsFor.set(year);
          this.tournamentsService.getList(year);
        });
      }
    });

    // Load the list whenever what it's for changes
    effect(() => {
      const key = this.listKey();
      if (key) {
        untracked(() => this.load(key));
      }
    });
  }

  private load(key: string): void {
    this.requestedKey.set(key);
    const [kind, id] = key.split(':');
    if (kind === 'dues') {
      this.paymentsService.getLeagueDuesPaymentDataList(Number(id));
    } else {
      this.paymentsService.getTournamentEntryFeePaymentDataList(Number(id));
    }
  }

  selectKind(kind: PaymentKind | null): void {
    if (kind && kind !== this.kind()) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { type: kind },
        queryParamsHandling: 'merge',
      });
    }
  }

  statusTag(payment: PaymentRecord): { value: string; severity: 'success' | 'danger' } {
    if (payment.is_paid) {
      return { value: 'Paid', severity: 'success' };
    }
    const owed = amountOwed(payment);
    return {
      value: owed > 0 ? `Owes $${owed.toFixed(owed % 1 ? 2 : 0)}` : 'Unpaid',
      severity: 'danger',
    };
  }

  /** "Flight Dues, Paypal" under the golfer's name in the phone list. */
  subtitle(payment: PaymentRecord): string {
    return [payment.type, payment.method].filter(Boolean).join(', ');
  }

  save(payment: PaymentRecord): void {
    this.saving.set(true);
    const request: Observable<PaymentRecord> =
      this.kind() === 'dues'
        ? this.paymentsService.updateLeagueDuesPayment(payment as LeagueDuesPaymentData)
        : this.paymentsService.updateTournamentEntryFeePayment(
            payment as TournamentEntryFeePaymentData,
          );
    request.subscribe({
      next: () => {
        this.payments.update((rows) => rows?.map((row) => (row.id === payment.id ? payment : row)));
        this.saving.set(false);
        this.editing.set(null);
        this.messageService.add({
          severity: 'success',
          summary: 'Payment saved',
          detail: `Updated ${payment.golfer_name}'s payment`,
        });
      },
      error: (error: unknown) => {
        // The error interceptor has shown why; keep the dialog open to try again
        this.saving.set(false);
        this.log.error('Failed to save payment', error);
      },
    });
  }

  sendReminder(): void {
    const label =
      this.kind() === 'dues'
        ? String(this.selectedSeason()?.year ?? '')
        : (this.selectedTournament()?.name ?? '');
    this.emailOpen.set(false);
    window.location.href = reminderEmail(this.kind(), label, this.unpaid().withEmail);
  }
}
