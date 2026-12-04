import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  linkedSignal,
  signal,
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
import { Subscription } from 'rxjs';
import { MessageService } from 'primeng/api';

import { PaymentsService } from '../payments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { TournamentsService } from '../../tournaments/tournaments.service';
import { TournamentEntryFeePaymentData } from '../../shared/payment.model';
import { Season } from '../../shared/season.model';
import { TournamentInfo } from '../../shared/tournament.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-tournament-entry-fee-payments-list',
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
  templateUrl: './tournament-entry-fee-payments-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './tournament-entry-fee-payments-list.component.css',
})
export class TournamentEntryFeePaymentsListComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private paymentsService = inject(PaymentsService);
  private seasonsService = inject(SeasonsService);
  private tournamentsService = inject(TournamentsService);
  private messageService = inject(MessageService);

  readonly paymentList = this.paymentsService.tournamentEntryFeePayments;
  private readonly requested = signal(false);
  /**
   * Rows for the table: an editable copy of the service's list, reset whenever it reloads.
   * Empty until this page has asked for the selected tournament's payments, so a previous visit's rows never show.
   */
  readonly payments = linkedSignal<TournamentEntryFeePaymentData[]>(() =>
    this.requested() ? [...(this.paymentList.value() ?? [])] : [],
  );
  clonedPayments: Record<string, TournamentEntryFeePaymentData> = {};

  seasons: Season[] = [];
  selectedSeason: Season | null = null;

  tournaments: TournamentInfo[] = [];
  selectedTournament: TournamentInfo | null = null;
  private tournamentsSub: Subscription;

  isLoadingTournaments = false;
  /** Waiting for the selected tournament's payments, or for the tournament list before then. */
  get isLoading(): boolean {
    return this.requested() ? this.paymentList.loading() : this.isLoadingTournaments;
  }
  displayConfirmDialog = false;
  unpaidGolfersWithEmail: TournamentEntryFeePaymentData[] = [];
  unpaidGolfersWithoutEmail: TournamentEntryFeePaymentData[] = [];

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

  ngOnInit(): void {
    this.isLoadingTournaments = true;
    this.seasonsService.getSeasons().subscribe((seasons) => {
      this.cdr.markForCheck();
      this.seasons = seasons.sort((a, b) => b.year - a.year);
      this.seasonsService.getActiveSeason().subscribe((activeSeason) => {
        this.cdr.markForCheck();
        this.selectedSeason = activeSeason;
        if (this.selectedSeason) {
          this.tournamentsService.getList(this.selectedSeason.year);
        }
      });
    });

    this.tournamentsSub = this.tournamentsService
      .getListUpdateListener()
      .subscribe((tournaments) => {
        this.cdr.markForCheck();
        this.tournaments = tournaments;
        this.isLoadingTournaments = false;
      });
  }

  ngOnDestroy(): void {
    if (this.tournamentsSub) {
      this.tournamentsSub.unsubscribe();
    }
  }

  onSeasonChange(): void {
    if (this.selectedSeason) {
      this.selectedTournament = null;
      this.requested.set(false);
      this.isLoadingTournaments = true;
      this.tournamentsService.getList(this.selectedSeason.year);
    }
  }

  onTournamentChange(): void {
    if (this.selectedTournament) {
      this.fetchPayments();
    }
  }

  fetchPayments(): void {
    if (this.selectedTournament) {
      this.requested.set(true);
      this.paymentsService.getTournamentEntryFeePaymentDataList(this.selectedTournament.id);
    }
  }

  onRowEditInit(payment: TournamentEntryFeePaymentData): void {
    this.clonedPayments[payment.id] = { ...payment };
  }

  onRowEditSave(payment: TournamentEntryFeePaymentData): void {
    this.paymentsService.updateTournamentEntryFeePayment(payment).subscribe({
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

  onRowEditCancel(payment: TournamentEntryFeePaymentData, index: number): void {
    const original = this.clonedPayments[payment.id];
    this.payments.update((rows) => rows.map((row, i) => (i === index ? original : row)));
    delete this.clonedPayments[payment.id];
  }

  getMethodSeverity(method: string): 'info' | 'success' | 'warn' | 'secondary' | 'contrast' {
    if (!method) return 'contrast';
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
    const subject = encodeURIComponent(
      `APL Tournament Entry Fee: ${this.selectedTournament?.name}`,
    );
    const body = encodeURIComponent(
      `Friendly reminder that your entry fee for the ${this.selectedTournament?.name} tournament is still outstanding.`,
    );
    window.location.href = `mailto:?bcc=${emails}&subject=${subject}&body=${body}`;
    this.displayConfirmDialog = false;
  }
}
