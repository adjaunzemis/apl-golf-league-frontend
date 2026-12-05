import { Component, computed, effect, inject, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { CardModule } from 'primeng/card';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { FlightsDashboardComponent } from '../flights/flights-dashboard/flights-dashboard.component';
import { TournamentsDashboardComponent } from '../tournaments/tournaments-dashboard/tournaments-dashboard.component';
import { OfficersDashboardComponent } from '../officers/officers-dashboard/officers-dashboard.component';
import { RulesDashboardComponent } from '../rules-dashboard/rules-dashboard.component';
import { AnnouncementsDashboardComponent } from '../announcements-dashboard/announcements-dashboard.component';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { SeasonsService } from '../seasons/seasons.service';
import { Season } from '../shared/season.model';

@Component({
  selector: 'app-league-home',
  templateUrl: './league-home.component.html',
  styleUrl: './league-home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    CardModule,
    SelectModule,
    TagModule,
    FlightsDashboardComponent,
    TournamentsDashboardComponent,
    OfficersDashboardComponent,
    RulesDashboardComponent,
    AnnouncementsDashboardComponent,
    SectionErrorComponent,
  ],
})
export class LeagueHomeComponent {
  private seasonsService = inject(SeasonsService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly seasons = this.seasonsService.seasons;

  /** The `?year=` in the URL, if any. */
  private readonly yearFromUrl = toSignal(
    this.route.queryParams.pipe(map((params) => (params['year'] ? +params['year'] : undefined))),
  );

  /** The season in the URL, or the active season when the URL names none (or an unknown one). */
  readonly selectedSeason = computed(() => {
    const seasons = this.seasons.value();
    if (!seasons) {
      return undefined;
    }
    const year = this.yearFromUrl();
    return seasons.find((s) => s.year === year) ?? this.seasonsService.activeSeason();
  });

  constructor() {
    this.seasonsService.getSeasons();

    // Keep the URL on the season shown, so a link or reload comes back to it.
    effect(() => {
      const season = this.selectedSeason();
      if (season && season.year !== this.yearFromUrl()) {
        this.selectSeason(season);
      }
    });
  }

  selectSeason(season: Season): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { year: season.year },
      queryParamsHandling: 'merge',
    });
  }
}
