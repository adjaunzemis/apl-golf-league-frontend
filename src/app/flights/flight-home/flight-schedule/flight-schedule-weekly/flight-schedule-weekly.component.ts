import { Component, inject, OnInit, ChangeDetectionStrategy, input } from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { CarouselModule } from 'primeng/carousel';
import { TableModule } from 'primeng/table';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchData, MatchSummary } from 'src/app/shared/match.model';
import { MatchesService } from 'src/app/matches/matches.service';
import { MatchScorecardComponent } from 'src/app/matches/match-scorecard/match-scorecard.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-flight-schedule-weekly',
  templateUrl: './flight-schedule-weekly.component.html',
  styleUrl: './flight-schedule-weekly.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    NgClass,
    CarouselModule,
    TableModule,
    TableSkeletonComponent,
    MatchScorecardComponent,
    SectionErrorComponent,
  ],
})
export class FlightScheduleWeeklyComponent implements OnInit {
  readonly info = input.required<FlightInfo>();
  readonly matches = input.required<MatchSummary[]>();
  readonly currentWeek = input.required<number>();
  readonly numMatchesVisible = input(3);

  matchesPerWeek: Record<string, MatchSummary[]> = {};
  weeklyMatches: MatchWeekData[] = [];

  selectedMatch: MatchSummary | undefined;

  private matchesService = inject(MatchesService);
  /** The match details from MatchesService, which may be for a match picked on another page. */
  readonly matchDetails = this.matchesService.match;

  /** The selected match's details (scorecard); `undefined` until they load. */
  get selectedMatchData(): MatchData | undefined {
    const data = this.matchDetails.value();
    return data && data.match_id === this.selectedMatch?.match_id ? data : undefined;
  }

  ngOnInit(): void {
    for (let week = 1; week <= this.info().weeks; week++) {
      this.matchesPerWeek[week.toString()] = [];
    }

    for (const match of this.matches()) {
      this.matchesPerWeek[match.week.toString()].push(match);
    }

    for (let week = 1; week <= this.info().weeks; week++) {
      this.weeklyMatches[week - 1] = {
        week: week,
        matches: this.matchesPerWeek[week.toString()],
      };
    }
  }

  isWinnerHome(match: MatchSummary): boolean {
    if (match.home_score === null || match.away_score === null) {
      return false;
    }
    return match.home_score >= match.away_score;
  }

  isWinnerAway(match: MatchSummary): boolean {
    if (match.home_score === null || match.away_score === null) {
      return false;
    }
    return match.away_score >= match.home_score;
  }

  getWeekSpan(week: number): string {
    const d1 = new Date(this.info().start_date);
    d1.setDate(d1.getDate() + 7 * (week - 1));

    const d2 = new Date(d1);
    d2.setDate(d2.getDate() + 6);

    return (
      d1.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }) +
      ' - ' +
      d2.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })
    );
  }

  getPageForCurrentWeek(): number {
    if (this.currentWeek() <= this.numMatchesVisible() - 1) {
      return 0;
    }
    if (this.currentWeek() >= this.info().weeks - 1) {
      return this.info().weeks - this.numMatchesVisible();
    }
    return this.currentWeek() - (this.numMatchesVisible() - 1);
  }

  onMatchSelected(): void {
    if (!this.selectedMatch) {
      return; // no match to load
    }
    if (this.selectedMatchData) {
      return; // this match is already loaded
    }
    this.matchesService.getMatch(this.selectedMatch.match_id);
  }

  getMatchTitle(match: MatchSummary, matchData?: MatchData): string {
    const homeTeam = match.home_team_name;
    const homeScore = match.home_score;
    const awayTeam = match.away_team_name;
    const awayScore = match.away_score;

    if (homeScore === null || awayScore === null) {
      return `${homeTeam} vs ${awayTeam} - To Be Played`;
    }

    let title: string;
    if (homeScore > awayScore) {
      title = `${homeTeam} (${homeScore}) def. ${awayTeam} (${awayScore})`;
    } else if (awayScore > homeScore) {
      title = `${awayTeam} (${awayScore}) def. ${homeTeam} (${homeScore})`;
    } else {
      title = `${homeTeam} (${homeScore}) tied ${awayTeam} (${awayScore})`;
    }

    if (matchData?.rounds.length == 0) {
      title += ' by forfeit';
    }

    return title;
  }

  isMatchPlayed(matchData?: MatchData): boolean {
    return matchData !== undefined && matchData.rounds.length > 0;
  }
}

interface MatchWeekData {
  week: number;
  matches: MatchSummary[];
}
