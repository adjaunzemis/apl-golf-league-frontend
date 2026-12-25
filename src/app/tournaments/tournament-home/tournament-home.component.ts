import { Component, inject, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';

import { ActivatedRoute } from '@angular/router';

import { TournamentInfoComponent } from './tournament-info/tournament-info.component';
import { TournamentDivisionsComponent } from './tournament-divisions/tournament-divisions.component';
import { TournamentTeamsComponent } from './tournament-teams/tournament-teams.component';
import { TournamentStandingsComponent } from './tournament-standings/tournament-standings.component';
import { TournamentStatisticsComponent } from './tournament-statistics/tournament-statistics.component';
import { TournamentScorecardComponent } from './tournament-scorecard/tournament-scorecard.component';
import { TournamentsService } from '../tournaments.service';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

import { LoggerService } from 'src/app/shared/logger.service';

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
    SectionErrorComponent,
  ],
})
export class TournamentHomeComponent implements OnInit {
  private log = inject(LoggerService).scoped('TournamentHomeComponent');
  private route = inject(ActivatedRoute);
  private tournamentsService = inject(TournamentsService);

  // Each section reads its own request's state, so it shows a skeleton, its data or an error.
  readonly info = this.tournamentsService.info;
  readonly divisions = this.tournamentsService.divisions;
  readonly teams = this.tournamentsService.teams;
  readonly standings = this.tournamentsService.standings;
  readonly statistics = this.tournamentsService.statistics;
  /** Rounds for the team picked in the standings. */
  readonly teamRounds = this.tournamentsService.teamRounds;
  /** The picked team's score on each track, from the server (#361). */
  readonly teamTrackRounds = this.tournamentsService.teamTrackRounds;
  private tournamentId: number | null = null;

  readonly selectedTeamId = signal<number | null>(null);

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      if (params && params.id) {
        this.log.debug('Processing route with query parameter: id=' + params.id);
        const tournamentId = params.id;
        this.tournamentId = +tournamentId;

        // Each request clears its section, so it shows its skeleton until its own data arrives.
        this.selectedTeamId.set(null);
        this.tournamentsService.getInfo(tournamentId);
        this.tournamentsService.getDivisions(tournamentId);
        this.tournamentsService.getTeams(tournamentId);
        this.tournamentsService.getStandings(tournamentId);
        this.tournamentsService.getStatistics(tournamentId);
      }
    });
  }

  onTeamSelected(teamId: number) {
    this.selectedTeamId.set(teamId);
    this.tournamentsService.getRoundsForTeam(teamId);
    if (this.tournamentId !== null) {
      this.tournamentsService.getTeamTrackRounds(this.tournamentId, teamId);
    }
  }
}
