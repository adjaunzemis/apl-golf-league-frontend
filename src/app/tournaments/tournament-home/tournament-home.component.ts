import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
} from '@angular/core';

import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { TournamentInfoComponent } from './tournament-info/tournament-info.component';
import { TournamentDivisionsComponent } from './tournament-divisions/tournament-divisions.component';
import { TournamentTeamsComponent } from './tournament-teams/tournament-teams.component';
import { TournamentStandingsComponent } from './tournament-standings/tournament-standings.component';
import { TournamentStatisticsComponent } from './tournament-statistics/tournament-statistics.component';
import { TournamentScorecardComponent } from './tournament-scorecard/tournament-scorecard.component';
import { TournamentsService } from '../tournaments.service';
import {
  TournamentDivision,
  TournamentInfo,
  TournamentStandings,
  TournamentStatistics,
  TournamentTeam,
} from 'src/app/shared/tournament.model';
import { RoundData } from 'src/app/shared/round.model';

@Component({
  selector: 'app-tournament-home',
  templateUrl: './tournament-home.component.html',
  styleUrl: './tournament-home.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TournamentInfoComponent,
    TournamentDivisionsComponent,
    TournamentStandingsComponent,
    TournamentStatisticsComponent,
    TournamentTeamsComponent,
    TournamentScorecardComponent,
  ],
})
export class TournamentHomeComponent implements OnInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  info: TournamentInfo | undefined;
  divisions: TournamentDivision[] | undefined;
  teams: TournamentTeam[] | undefined;
  standings: TournamentStandings | undefined;
  statistics: TournamentStatistics | undefined;
  selectedTeamRounds: RoundData[] | undefined;

  selectedTeamId: number | null = null;

  private route = inject(ActivatedRoute);

  private tournamentsService = inject(TournamentsService);
  private infoSub: Subscription;
  private divisionsSub: Subscription;
  private teamsSub: Subscription;
  private standingsSub: Subscription;
  private statisticsSub: Subscription;
  private roundsSub: Subscription;

  ngOnInit(): void {
    this.infoSub = this.tournamentsService.getInfoUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.info = result;
    });
    this.divisionsSub = this.tournamentsService.getDivisionsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.divisions = result;
    });
    this.teamsSub = this.tournamentsService.getTeamsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.teams = result;
    });
    this.standingsSub = this.tournamentsService.getStandingsUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      this.standings = result;
    });
    this.statisticsSub = this.tournamentsService
      .getStatisticsUpdateListener()
      .subscribe((result) => {
        this.cdr.markForCheck();
        this.statistics = result;
      });
    this.roundsSub = this.tournamentsService
      .getRoundsForTeamUpdateListener()
      .subscribe((result) => {
        this.cdr.markForCheck();
        this.selectedTeamRounds = result;
      });

    this.route.queryParams.subscribe((params) => {
      this.cdr.markForCheck();
      if (params && params.id) {
        console.log(
          '[TournamentHomeComponent] Processing route with query parameter: id=' + params.id,
        );
        const tournamentId = params.id;

        // Back to "not loaded" so each section shows its skeleton until its own data arrives.
        this.info = undefined;
        this.divisions = undefined;
        this.teams = undefined;
        this.standings = undefined;
        this.statistics = undefined;
        this.selectedTeamRounds = undefined;
        this.selectedTeamId = null;

        this.tournamentsService.getInfo(tournamentId);
        this.tournamentsService.getDivisions(tournamentId);
        this.tournamentsService.getTeams(tournamentId);
        this.tournamentsService.getStandings(tournamentId);
        this.tournamentsService.getStatistics(tournamentId);
      }
    });
  }

  ngOnDestroy(): void {
    this.infoSub.unsubscribe();
    this.divisionsSub.unsubscribe();
    this.teamsSub.unsubscribe();
    this.standingsSub.unsubscribe();
    this.statisticsSub.unsubscribe();
    this.roundsSub.unsubscribe();
  }

  onTeamSelected(teamId: number) {
    this.selectedTeamId = teamId;
    this.tournamentsService.getRoundsForTeam(this.selectedTeamId);
  }
}
