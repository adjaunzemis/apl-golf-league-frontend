import {
  Component,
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
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { RippleModule } from 'primeng/ripple';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';

import { PaymentsService } from '../payments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { LeagueDuesPaymentData } from '../../shared/payment.model';
import { Season } from '../../shared/season.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-league-dues-payments-list',
  imports: [
    CurrencyPipe,
    FormsModule,
    ButtonModule,
    CardModule,
    DialogModule,
    IconFieldModule,
    InputIconModule,
    InputNumberModule,
    InputTextModule,
    RippleModule,
    SelectModule,
    TableModule,
    TagModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
  templateUrl: './league-dues-payments-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './league-dues-payments-list.component.css',
})
export class LeagueDuesPaymentsListComponent {
  private cdr = inject(ChangeDetectorRef);
  private paymentsService = inject(PaymentsService);
  private seasonsService = inject(SeasonsService);
  private messageService = inject(MessageService);

  readonly paymentList = this.paymentsService.leagueDuesPayments;
  private readonly requested = signal(false);
  /**
   * Rows for the table: an editable copy of the service's list, reset whenever it reloads.
   * Empty until this page has asked for this season's payments, so a previous visit's rows never show.
   */
  readonly payments = linkedSignal<LeagueDuesPaymentData[]>(() =>
    this.requested() ? [...(this.paymentList.value() ?? [])] : [],
  );
  clonedPayments: Record<string, LeagueDuesPaymentData> = {};

  readonly seasonList = this.seasonsService.seasons;
  /** Seasons for the dropdown, newest first. */
  readonly seasons = computed(() =>
    [...(this.seasonList.value() ?? [])].sort((a, b) => b.year - a.year),
  );
  /** The season shown: the active one until another is picked. */
  readonly selectedSeason = linkedSignal<Season | undefined>(() =>
    this.seasonsService.activeSeason(),
  );

  /** Waiting for this season's payments (first load or refresh). */
  get isLoading(): boolean {
    return !this.requested() || this.paymentList.loading();
  }
  displayConfirmDialog = false;
  unpaidGolfersWithEmail: LeagueDuesPaymentData[] = [];
  unpaidGolfersWithoutEmail: LeagueDuesPaymentData[] = [];

  statusOptions = [
    { label: 'Paid', value: true },
    { label: 'Unpaid', value: false },
  ];

  methodOptions = [
    { label: 'Paypal', value: 'Paypal' },
    { label: 'Exempt', value: 'Exempt' },
    { label: 'Linked', value: 'Linked' },
    { label: 'Cash Or Check', value: 'Cash Or Check' },
  ];

  constructor() {
    this.seasonsService.getSeasons();

    // Show the active season's payments once the season list is in.
    effect(() => {
      if (this.seasonsService.activeSeason()) {
        untracked(() => this.fetchPayments());
      }
    });
  }

  onSeasonChange(season: Season): void {
    this.selectedSeason.set(season);
    this.fetchPayments();
  }

  fetchPayments(): void {
    const season = this.selectedSeason();
    if (season) {
      this.requested.set(true);
      this.paymentsService.getLeagueDuesPaymentDataList(season.year);
    }
  }

  onRowEditInit(payment: LeagueDuesPaymentData): void {
    this.clonedPayments[payment.id] = { ...payment };
  }

  onRowEditSave(payment: LeagueDuesPaymentData): void {
    this.paymentsService.updateLeagueDuesPayment(payment).subscribe({
      next: () => {
        this.cdr.markForCheck();
        delete this.clonedPayments[payment.id];
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Payment updated successfully',
        });
      },
      error: () => {
        this.cdr.markForCheck();
        this.onRowEditCancel(
          payment,
          this.payments().findIndex((p) => p.id === payment.id),
        );
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update payment',
        });
      },
    });
  }

  onRowEditCancel(payment: LeagueDuesPaymentData, index: number): void {
    const original = this.clonedPayments[payment.id];
    this.payments.update((rows) => rows.map((row, i) => (i === index ? original : row)));
    delete this.clonedPayments[payment.id];
  }

  getMethodSeverity(method: string): 'info' | 'success' | 'warn' | 'secondary' | 'contrast' {
    switch (method.toLowerCase()) {
      case 'paypal':
        return 'info';
      case 'cash or check':
        return 'success';
      case 'exempt':
        return 'warn';
      case 'linked':
        return 'secondary';
      default:
        return 'contrast';
    }
  }

  emailUnpaidGolfers(): void {
    const unpaidGolfers = this.payments().filter(
      (p) => !p.is_paid && p.method?.toLowerCase() !== 'exempt',
    );

    if (unpaidGolfers.length === 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'No Unpaid Golfers',
        detail: 'No unpaid golfers were found matching the criteria.',
      });
      return;
    }

    this.unpaidGolfersWithEmail = unpaidGolfers.filter((p) => p.golfer_email);
    this.unpaidGolfersWithoutEmail = unpaidGolfers.filter((p) => !p.golfer_email);

    if (this.unpaidGolfersWithEmail.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'No Emails Available',
        detail: 'None of the unpaid golfers have an email address on file.',
      });
      return;
    }

    this.displayConfirmDialog = true;
  }

  confirmSendEmail(): void {
    const emails = this.unpaidGolfersWithEmail.map((p) => p.golfer_email).join(',');
    const subject = encodeURIComponent('APL Golf League Dues');
    const body = encodeURIComponent(
      `Friendly reminder that your league dues for the ${this.selectedSeason()?.year} season are still outstanding.`,
    );
    window.location.href = `mailto:?bcc=${emails}&subject=${subject}&body=${body}`;
    this.displayConfirmDialog = false;
  }
}
