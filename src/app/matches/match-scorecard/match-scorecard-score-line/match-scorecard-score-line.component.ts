import { Component, ChangeDetectionStrategy, computed, input } from '@angular/core';
import { NgClass } from '@angular/common';

import { MatchData, MatchWinner } from 'src/app/shared/match.model';

/**
 * The arrows under a match scorecard: who won each hole and the match. Both come from the API
 * (backend #435): the hole results use the team handicap difference, and the match goes to the
 * team with more points. A tie shows a dash (holes) or both arrows (match).
 */
@Component({
  selector: 'app-match-scorecard-score-line',
  templateUrl: './match-scorecard-score-line.component.html',
  styleUrl: './match-scorecard-score-line.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass],
})
export class MatchScorecardScoreLineComponent {
  readonly match = input.required<MatchData>();

  readonly topTeamId = input.required<number>();
  readonly bottomTeamId = input.required<number>();

  /** The team id that won each hole, or -1 for a tie */
  readonly holeWinningTeamIds = computed(() =>
    this.match().hole_results.map((result) => this.teamId(result.winner)),
  );

  /** The team id that won the match, or -1 for a tie or an unscored match */
  readonly winningTeamId = computed(() => this.match().winner_team_id ?? -1);

  private teamId(winner: MatchWinner): number {
    const match = this.match();
    return winner === 'Home' ? match.home_team_id : winner === 'Away' ? match.away_team_id : -1;
  }
}
