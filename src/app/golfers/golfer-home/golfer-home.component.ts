import {
  Component,
  inject,
  ChangeDetectionStrategy,
  effect,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params } from '@angular/router';
import { CardModule } from 'primeng/card';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';

import { GolferInfoComponent } from './golfer-info/golfer-info.component';
import { GolfersService } from '../golfers.service';
import { Season } from 'src/app/shared/season.model';
import { RoundsService } from 'src/app/rounds/rounds.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { GolferTeamsComponent } from './golfer-teams/golfer-teams.component';
import { FlightsService } from 'src/app/flights/flights.service';
import { TournamentsService } from 'src/app/tournaments/tournaments.service';
import { GolferRoundsComponent } from './golfer-rounds/golfer-rounds.component';
import { GolferHandicapComponent } from './golfer-handicap/golfer-handicap.component';
import { GolferStatisticsComponent } from './golfer-statistics/golfer-statistics.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

import { LoggerService } from 'src/app/shared/logger.service';

@Component({
  selector: 'app-golfer-home',
  templateUrl: './golfer-home.component.html',
  styleUrl: './golfer-home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    CardModule,
    SelectModule,
    TagModule,
    GolferInfoComponent,
    GolferTeamsComponent,
    GolferRoundsComponent,
    GolferHandicapComponent,
    GolferStatisticsComponent,
    SectionErrorComponent,
  ],
})
export class GolferHomeComponent {
  private log = inject(LoggerService).scoped('GolferHomeComponent');
  golferId: number;

  private golfersService = inject(GolfersService);
  private roundsService = inject(RoundsService);
  readonly golfer = this.golfersService.golfer;
  readonly teams = this.golfersService.golferTeams;
  readonly scoringRecord = this.golfersService.golferScoringRecord;
  readonly statistics = this.golfersService.golferStatistics;
  readonly rounds = this.roundsService.rounds;

  private seasonsService = inject(SeasonsService);
  readonly seasons = this.seasonsService.seasons;
  readonly selectedSeason = signal<Season | undefined>(undefined);

  private flightsService = inject(FlightsService);
  /** The season's flights, for team logos. */
  readonly flightList = this.flightsService.list;
  private tournamentsService = inject(TournamentsService);
  /** The season's tournaments, for team logos. */
  readonly tournamentList = this.tournamentsService.list;

  private route = inject(ActivatedRoute);
  private readonly queryParams = toSignal(this.route.queryParams);

  constructor() {
    // The service outlives this page; don't show the previously viewed golfer while this one loads.
    this.golfersService.resetGolferDetails();
    this.roundsService.resetRounds();
    this.seasonsService.getSeasons();

    // The golfer loads from the URL straight away; the season's data once the season list is in.
    effect(() => {
      const params = this.queryParams();
      const seasons = this.seasons.value();
      if (params) {
        untracked(() => this.applyUrl(params, seasons));
      }
    });
  }

  private applyUrl(params: Params, seasons: Season[] | undefined): void {
    const newGolferId = params['id'] ? +params['id'] : null;
    const yearFromUrl = params['year'] ? +params['year'] : null;

    let seasonChanged = false;
    let golferChanged = false;

    if (newGolferId && this.golferId !== newGolferId) {
      this.golferId = newGolferId;
      golferChanged = true;
    }

    if (seasons) {
      const selected = this.selectedSeason();
      if (yearFromUrl) {
        if (!selected || selected.year !== yearFromUrl) {
          this.selectedSeason.set(seasons.find((s) => s.year === yearFromUrl));
          seasonChanged = true;
        }
      } else if (!selected) {
        this.selectedSeason.set(seasons.find((s) => s.is_active));
        seasonChanged = true;
      }
    }

    if (golferChanged) {
      const prevSunday = this.getActiveHandicapDeadline(new Date());
      this.golfersService.getGolfer(this.golferId, prevSunday);
    }

    if (golferChanged || seasonChanged) {
      this.getSelectedSeasonData();
    }
  }

  onSeasonSelected(season: Season): void {
    this.selectedSeason.set(season);
    this.getSelectedSeasonData();
  }

  private getActiveHandicapDeadline(d: Date): Date {
    const t = new Date(d);
    t.setDate(t.getDate() - t.getDay()); // previous Sunday
    return t;
  }

  private getSelectedSeasonData(): void {
    const season = this.selectedSeason();
    if (this.golferId && season) {
      this.log.debug(`Fetching golfer data for year=${season.year}`);

      // Back to "not loaded" so each section shows its skeleton until its own data arrives.
      // (Sections backed by a service RequestState do this themselves when requested.)

      this.golfersService.getGolferTeamData(this.golferId, season.year);
      this.golfersService.getGolferHandicapScoringRecord(this.golferId, season.year);
      this.golfersService.getGolferStatistics(this.golferId, season.year);
      this.roundsService.getRounds(this.golferId, season.year);
      this.flightsService.getList(season.year);
      this.tournamentsService.getList(season.year);
    }
  }
}
