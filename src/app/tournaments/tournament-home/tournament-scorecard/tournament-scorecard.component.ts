import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';
import { TitleCasePipe } from '@angular/common';

import { TournamentInfo, TournamentTeamRound } from '../../../shared/tournament.model';
import { RoundData } from '../../../shared/round.model';

import { ScoreMode } from '../../../shared/score-mode.model';
import { ScorecardHoleLineComponent } from '../../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { ScorecardTitleLineComponent } from '../../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { teamScoreRound } from '../../team-round';

/** One track of the team's scorecard: its rounds and the team's score line. */
export interface ScorecardTrack {
  trackId: number;
  rounds: RoundData[];
  teamRound?: RoundData;
}

@Component({
  selector: 'app-tournament-scorecard',
  templateUrl: './tournament-scorecard.component.html',
  styleUrl: './tournament-scorecard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TitleCasePipe,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    ScorecardTitleLineComponent,
  ],
})
export class TournamentScorecardComponent {
  readonly info = input.required<TournamentInfo>();
  readonly rounds = input.required<RoundData[]>();
  /** The team's score on each track, computed by the server from its posted rounds (#361). */
  readonly teamRounds = input<TournamentTeamRound[]>([]);

  scoreMode = ScoreMode.GROSS;

  roundIdx = 0;

  /** The tracks played, in the order of the team's rounds. */
  readonly tracks = computed<ScorecardTrack[]>(() => {
    const info = this.info();
    const all = this.rounds();
    // A scramble round is listed once for each of its golfers
    const rounds = info.scramble
      ? all.filter((r, i) => all.findIndex((o) => o.round_id === r.round_id) === i)
      : all;
    const trackIds = [...new Set(rounds.map((r) => r.track_id))];
    return trackIds.map((trackId) => {
      const trackRounds = rounds.filter((r) => r.track_id === trackId);
      const team = this.teamRounds().find((t) => t.track_id === trackId);
      return {
        trackId,
        rounds: trackRounds,
        teamRound: team
          ? teamScoreRound(team, trackRounds[0], this.getTeamRoundTitle(), info.scramble)
          : undefined,
      };
    });
  });

  /** The round whose tee details a track shows: the one picked in the title line, if on it. */
  teeRound(track: ScorecardTrack): RoundData {
    return track.rounds[Math.min(this.roundIdx, track.rounds.length - 1)];
  }

  getTournamentTitle(): string {
    return this.rounds()[0].course_name;
  }

  getTournamentSubtitle(): string {
    return new Date(this.rounds()[0].date_played).toLocaleDateString('en-us', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  getRoundSubtitle(round: RoundData): string {
    return (
      round.tee_name +
      ' - Hcp: ' +
      (round.golfer_playing_handicap ? round.golfer_playing_handicap.toFixed(0) : '--')
    );
  }

  getTeamRoundTitle(): string {
    const info = this.info();
    if (info.scramble) {
      return 'Scramble';
    } else if (info.bestball > 1) {
      return `${info.bestball} Best Balls`;
    } else {
      return 'Best Ball';
    }
  }

  getTeamRoundSubtitle(track: ScorecardTrack): string {
    if (this.info().scramble) {
      const handicap = track.rounds[0].golfer_playing_handicap;
      return `${this.scoreMode} - Hcp: ${handicap ? handicap.toFixed(0) : '--'}`;
    }
    return `${this.scoreMode}`;
  }
}
