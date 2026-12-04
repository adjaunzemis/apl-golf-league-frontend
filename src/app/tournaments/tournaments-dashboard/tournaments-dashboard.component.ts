import {
  Component,
  computed,
  inject,
  OnChanges,
  OnDestroy,
  OnInit,
  signal,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  ChangeDetectorRef,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

import { TournamentInfo } from '../../shared/tournament.model';
import { TournamentsService } from '../tournaments.service';
import { Season } from 'src/app/shared/season.model';
import { AuthService } from 'src/app/auth/auth.service';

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
  ],
})
export class TournamentsDashboardComponent implements OnInit, OnDestroy, OnChanges {
  private cdr = inject(ChangeDetectorRef);
  isLoading = true;

  readonly season = input.required<Season>();

  tournaments = signal<TournamentInfo[]>([]);
  private tournamentsSub: Subscription;
  private tournamentsService = inject(TournamentsService);
  private authService = inject(AuthService);

  user = signal(this.authService.user.value);
  canEdit = computed(() => {
    const u = this.user();
    return u?.is_admin || u?.edit_tournaments;
  });

  ngOnInit(): void {
    this.tournamentsSub = this.tournamentsService.getListUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      console.log(`[TournamentsDashboardComponent] Received list of ${result.length} tournaments`);
      this.tournaments.set([...result]);
      this.isLoading = false;
    });

    this.authService.user.subscribe((u) => {
      this.cdr.markForCheck();
      this.user.set(u);
    });
  }

  ngOnDestroy(): void {
    this.tournamentsSub.unsubscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const season = this.season();
    if (changes['season'] && season) {
      this.isLoading = true;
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
