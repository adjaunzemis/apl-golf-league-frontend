import {
  Component,
  computed,
  inject,
  OnChanges,
  OnInit,
  signal,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  ChangeDetectorRef,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

import { TournamentInfo } from '../../shared/tournament.model';
import { TournamentsService } from '../tournaments.service';
import { Season } from 'src/app/shared/season.model';
import { AuthService } from 'src/app/auth/auth.service';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-tournaments-dashboard',
  templateUrl: './tournaments-dashboard.component.html',
  styleUrl: './tournaments-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    NgClass,
    RouterModule,
    CardModule,
    DataViewModule,
    CardListSkeletonComponent,
    ButtonModule,
    TooltipModule,
    SectionErrorComponent,
  ],
})
export class TournamentsDashboardComponent implements OnInit, OnChanges {
  private cdr = inject(ChangeDetectorRef);

  readonly season = input.required<Season>();

  private tournamentsService = inject(TournamentsService);
  /** The season's tournaments, from TournamentsService. */
  readonly tournamentList = this.tournamentsService.list;
  readonly tournaments = computed(() => this.tournamentList.value() ?? []);
  readonly isLoading = computed(() => !this.tournamentList.value() && !this.tournamentList.error());
  private authService = inject(AuthService);

  user = signal(this.authService.user.value);
  canEdit = computed(() => {
    const u = this.user();
    return u?.is_admin || u?.edit_tournaments;
  });

  ngOnInit(): void {
    this.authService.user.subscribe((u) => {
      this.cdr.markForCheck();
      this.user.set(u);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const season = this.season();
    if (changes['season'] && season) {
      this.tournamentsService.getList(season.year);
    }
  }

  getName(tournament: TournamentInfo): string {
    let name = tournament.name;
    if (!this.season().is_active) {
      name += ` (${tournament.year})`;
    }
    return name;
  }

  getOrganizersEmailList(): string {
    // TODO: Deduplicate emails
    let emailList = '';
    for (const tournament of this.tournaments()) {
      if (tournament.secretary_email) {
        emailList += tournament.secretary_email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }
}
