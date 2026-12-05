import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';

import { MatchData } from '../../shared/match.model';
import { RoundData } from '../../shared/round.model';

import { MatchScorecardScoreLineComponent } from './match-scorecard-score-line/match-scorecard-score-line.component';
import { ScoreMode } from 'src/app/shared/score-mode.model';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';

@Component({
  selector: 'app-match-scorecard',
  templateUrl: './match-scorecard.component.html',
  styleUrl: './match-scorecard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    ScorecardTitleLineComponent,
    MatchScorecardScoreLineComponent,
  ],
})
export class MatchScorecardComponent {
  readonly match = input.required<MatchData>();
  /** The team to show on top; 0 (or unset) means the home team. */
  readonly topTeamId = input.required<number>();
  readonly topTeam = computed(() => this.topTeamId() || this.match().home_team_id);
  readonly bottomTeam = computed(() => {
    const match = this.match();
    return this.topTeam() === match.home_team_id ? match.away_team_id : match.home_team_id;
  });

  scoreMode = ScoreMode.GROSS;

  roundIdx = 0;

  getMatchTitle(): string {
    return this.match().rounds[0].course_name + ' - ' + this.match().rounds[0].track_name;
  }

  getMatchSubtitle(): string {
    return new Date(this.match().rounds[0].date_played).toLocaleDateString('en-us', {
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
}
