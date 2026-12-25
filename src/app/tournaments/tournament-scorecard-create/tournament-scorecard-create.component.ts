import {
  Component,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
  effect,
  linkedSignal,
  untracked,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SelectModule, SelectChangeEvent } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';

import { TournamentsService } from '../tournaments.service';
import { SeasonsService } from '../../seasons/seasons.service';
import { CoursesService } from '../../courses/courses.service';
import {
  TournamentTeam,
  TournamentInfo,
  TournamentData,
  TournamentPreview,
  TournamentScorecardRound,
  TournamentTeamRound,
  TournamentTeamScorecard,
} from '../../shared/tournament.model';
import { RoundData } from '../../shared/round.model';
import { Course } from '../../shared/course.model';
import { Season } from '../../shared/season.model';

import { TournamentInput, RoundInput } from '../../shared/match.model';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { teamScoreRound } from '../team-round';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

/** How long to wait after a score is typed before asking the server to score the card. */
export const PREVIEW_DELAY_MS = 300;

@Component({
  selector: 'app-tournament-scorecard-create',
  templateUrl: './tournament-scorecard-create.component.html',
  styleUrl: './tournament-scorecard-create.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    ReactiveFormsModule,
    SelectModule,
    ButtonModule,
    CardModule,
    TagModule,
    SkeletonModule,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    ScorecardTitleLineComponent,
    SectionErrorComponent,
  ],
})
export class TournamentScorecardCreateComponent {
  private cdr = inject(ChangeDetectorRef);
  private tournamentsService = inject(TournamentsService);
  private seasonsService = inject(SeasonsService);
  private coursesService = inject(CoursesService);
  private messageService = inject(MessageService);

  // One flag per request, so each part of the form waits only for its own data (#278)
  /** The season's tournaments and the chosen tournament's data, from TournamentsService. */
  readonly tournamentInfoList = this.tournamentsService.list;
  readonly tournamentData = this.tournamentsService.tournament;
  readonly loadingTournaments = computed(
    () => !this.tournamentInfoList.value() && !this.tournamentInfoList.error(),
  );
  readonly loadingTournament = computed(() => this.tournamentData.loading());
  /** The tournament's course, from CoursesService. */
  readonly courseDetails = this.coursesService.course;
  readonly loadingCourse = computed(() => this.courseDetails.loading());
  readonly loadingAny = computed(
    () => this.loadingTournaments() || this.loadingTournament() || this.loadingCourse(),
  );
  isSubmitting = false;
  isReadOnly = false;

  readonly seasons = this.seasonsService.seasons;
  /** The season to post scores for: the active one until another is picked. */
  readonly selectedSeason = linkedSignal<Season | undefined>(() =>
    this.seasonsService.activeSeason(),
  );

  readonly tournaments = computed(() => this.tournamentInfoList.value() ?? []);
  selectedTournamentInfo: TournamentInfo | null = null;
  selectedTournamentData: TournamentData | null = null;

  teams: TournamentTeam[] = [];
  selectedTeam: TournamentTeam | null = null;

  course: Course | null = null;

  rounds: RoundData[] = [];
  teamRounds = new Map<number, RoundData>();

  /** A team's blank card (handicaps, strokes), the live preview and posted team scores (#361). */
  readonly teamScorecard = this.tournamentsService.teamScorecard;
  readonly preview = this.tournamentsService.preview;
  readonly teamTrackRounds = this.tournamentsService.teamTrackRounds;
  /** Each entry round's golfers and the playing handicap the server computed for it. */
  private readonly roundSources = new Map<RoundData, { golferIds: number[]; computed: number }>();
  private previewTimer: ReturnType<typeof setTimeout> | undefined;

  get uniqueTrackIds(): number[] {
    return Array.from(new Set(this.rounds.map((r) => r.track_id)));
  }

  getTrackName(trackId: number): string {
    return this.rounds.find((r) => r.track_id === trackId)?.track_name || 'Track';
  }

  getRoundsForTrack(trackId: number): RoundData[] {
    return this.rounds.filter((r) => r.track_id === trackId);
  }

  constructor() {
    this.seasonsService.getSeasons();
    // List the active season's tournaments once the season list is in.
    effect(() => {
      const season = this.seasonsService.activeSeason();
      if (season) {
        untracked(() => this.tournamentsService.getList(season.year));
      }
    });

    // The chosen tournament's data (teams, course) has loaded, or reloaded after posting scores
    effect(() => {
      const data = this.tournamentData.value();
      untracked(() => {
        if (data && data.id === this.selectedTournamentInfo?.id) {
          this.cdr.markForCheck();
          this.selectedTournamentData = data;
          if (data.course_id) {
            this.coursesService.getCourse(data.course_id);
          }

          // Map teams from TournamentData (TournamentTeamData[]) to our local format (TournamentTeam[])
          if (data.teams) {
            this.teams = data.teams.map((ttd) => ({
              tournament_id: ttd.tournament_id,
              team_id: ttd.id,
              name: ttd.name,
              golfers: ttd.golfers.map((g) => ({
                golfer_id: g.golfer_id,
                name: g.golfer_name,
                role: g.role,
                division: g.division_name,
                handicap_index: g.handicap_index,
                email: g.golfer_email,
              })),
              rounds: ttd.rounds,
            }));
          }
          if (this.selectedTeam) {
            // Refresh selection if it was already selected
            const updatedTeam = this.teams.find((t) => t.team_id === this.selectedTeam?.team_id);
            if (updatedTeam) {
              this.selectedTeam = updatedTeam;
              this.initializeRounds();
            }
          }
        }
      });
    });

    // The chosen tournament's course has loaded: build the scorecard rows from it
    effect(() => {
      const course = this.courseDetails.value();
      untracked(() => {
        if (course && course.id === this.selectedTournamentData?.course_id) {
          this.cdr.markForCheck();
          this.course = course;
          if (this.selectedTeam) {
            this.buildRounds();
          }
        }
      });
    });

    // The chosen team's blank scorecard has loaded: build the entry rows from it
    effect(() => {
      const card = this.teamScorecard.value();
      untracked(() => {
        if (card && card.team_id === this.selectedTeam?.team_id && !this.isReadOnly) {
          this.cdr.markForCheck();
          this.buildRounds();
        }
      });
    });

    // The server's scores for the entered holes: strokes and team scores
    effect(() => {
      const preview = this.preview.value();
      untracked(() => {
        if (preview && this.applyPreview(preview)) {
          this.cdr.markForCheck();
        }
      });
    });

    // A posted team's scores on each track
    effect(() => {
      const teamRounds = this.teamTrackRounds.value();
      untracked(() => {
        if (teamRounds && this.isReadOnly) {
          this.cdr.markForCheck();
          this.setTeamRounds(teamRounds);
        }
      });
    });
  }

  onSeasonChange(event: SelectChangeEvent): void {
    const season: Season | undefined = event.value;
    this.selectedSeason.set(season);
    this.clearTournamentSelection();
    if (season) {
      this.tournamentsService.getList(season.year);
    }
  }

  onTournamentChange(event: SelectChangeEvent): void {
    this.selectedTournamentInfo = event.value;
    this.course = null; // so rounds are never built from the previous tournament's course
    this.clearTeamSelection();
    if (this.selectedTournamentInfo) {
      this.tournamentsService.getTournament(this.selectedTournamentInfo.id);
    }
  }

  onTeamChange(event: SelectChangeEvent): void {
    this.selectedTeam = event.value;
    if (this.selectedTeam) {
      this.initializeRounds();
    } else {
      this.clearRounds();
    }
  }

  private clearTournamentSelection(): void {
    this.selectedTournamentInfo = null;
    this.selectedTournamentData = null;
    this.course = null; // so rounds are never built from the previous tournament's course
    this.clearTeamSelection();
  }

  private clearTeamSelection(): void {
    this.selectedTeam = null;
    this.clearRounds();
  }

  private clearRounds(): void {
    clearTimeout(this.previewTimer);
    this.rounds = [];
    this.teamRounds.clear();
    this.roundSources.clear();
    this.tournamentsService.clearPreview();
  }

  /** Loads what the chosen team's scorecard is built from: its posted rounds' team scores, or a blank card. */
  private initializeRounds(): void {
    if (!this.selectedTeam || !this.selectedTournamentData) return;
    this.clearRounds();
    this.isReadOnly = (this.selectedTeam.rounds?.length ?? 0) > 0;
    if (this.isReadOnly) {
      this.tournamentsService.getTeamTrackRounds(
        this.selectedTournamentData.id,
        this.selectedTeam.team_id,
      );
    } else {
      this.tournamentsService.getTeamScorecard(
        this.selectedTournamentData.id,
        this.selectedTeam.team_id,
      );
    }
    this.buildRounds();
  }

  /** Builds the rows once the course (and, for entry, the team's blank card) is in. */
  private buildRounds(): void {
    if (!this.selectedTeam || !this.course || !this.selectedTournamentData) return;
    if (this.isReadOnly) {
      const posted = this.selectedTeam.rounds ?? [];
      // A scramble round is listed once for each golfer: show it once, under the team's name
      this.rounds = this.selectedTournamentData.scramble
        ? posted
            .filter((r, i) => posted.findIndex((o) => o.round_id === r.round_id) === i)
            .map((r) => ({ ...r, golfer_name: this.selectedTeam!.name }))
        : posted;
      const teamRounds = this.teamTrackRounds.value();
      if (teamRounds) {
        this.setTeamRounds(teamRounds);
      }
      return;
    }

    const card = this.teamScorecard.value();
    if (!card || card.team_id !== this.selectedTeam.team_id) return;
    this.roundSources.clear();
    this.rounds = card.rounds
      .map((r) => this.entryRound(card, r))
      .filter((r): r is RoundData => r !== null);
    this.requestPreview();
  }

  private entryRound(card: TournamentTeamScorecard, r: TournamentScorecardRound): RoundData | null {
    const track = this.course?.tracks.find((t) => t.id === r.track_id);
    const tee = track?.tees.find((t) => t.id === r.tee_id);
    if (!this.course || !track || !tee) return null;

    const round: RoundData = {
      round_id: -1,
      date_played: this.selectedTournamentData!.date,
      round_type: 'Tournament',
      golfer_id: r.golfer_ids[0],
      // A scramble round is the team's
      golfer_name: this.selectedTournamentData?.scramble ? card.team_name : r.golfer_names[0],
      golfer_playing_handicap: r.playing_handicap,
      team_id: card.team_id,
      team_name: card.team_name,
      course_id: this.course.id,
      course_name: this.course.name,
      track_id: track.id,
      track_name: track.name,
      tee_id: tee.id,
      tee_name: tee.name,
      tee_gender: tee.gender,
      tee_rating: tee.rating,
      tee_slope: tee.slope,
      tee_par: r.holes.reduce((sum, h) => sum + h.par, 0),
      tee_color: tee.color,
      gross_score: 0,
      adjusted_gross_score: 0,
      net_score: 0,
      holes: r.holes.map((hole) => ({
        hole_result_id: -1,
        round_id: -1,
        tee_id: tee.id,
        hole_id: hole.hole_id,
        number: hole.number,
        par: hole.par,
        yardage: tee.holes.find((h) => h.id === hole.hole_id)?.yardage ?? 0,
        stroke_index: hole.stroke_index,
        handicap_strokes: hole.handicap_strokes,
        gross_score: 0,
        adjusted_gross_score: 0,
        net_score: 0,
        max_gross_score: hole.max_strokes,
      })),
    };
    this.roundSources.set(round, { golferIds: r.golfer_ids, computed: r.playing_handicap });
    return round;
  }

  /** The rounds to post or preview: gross scores, and any playing handicap changed by hand. */
  private roundInputs(): RoundInput[] {
    return this.rounds.map((round) => {
      const source = this.roundSources.get(round);
      const handicap = round.golfer_playing_handicap;
      return {
        team_id: round.team_id!,
        golfer_ids: source?.golferIds ?? [round.golfer_id],
        ...(handicap != null && handicap !== source?.computed
          ? { playing_handicap_override: handicap }
          : {}),
        course_id: round.course_id,
        track_id: round.track_id,
        tee_id: round.tee_id,
        holes: round.holes.map((h) => ({ hole_id: h.hole_id, gross_score: h.gross_score || 0 })),
      };
    });
  }

  private tournamentInput(): TournamentInput {
    return {
      tournament_id: this.selectedTournamentData!.id,
      date_played: this.selectedTournamentData!.date,
      rounds: this.roundInputs(),
    };
  }

  private requestPreview(): void {
    clearTimeout(this.previewTimer);
    if (this.isReadOnly || !this.selectedTournamentData || this.rounds.length === 0) return;
    this.tournamentsService.previewRounds(this.selectedTournamentData.id, this.tournamentInput());
  }

  /** Whether the preview is for the rows on screen as they are now. */
  private previewMatches(preview: TournamentPreview): boolean {
    return (
      preview.tournament_id === this.selectedTournamentData?.id &&
      preview.rounds.length === this.rounds.length &&
      preview.rounds.every((p, i) => {
        const round = this.rounds[i];
        return (
          p.tee_id === round.tee_id &&
          p.golfer_ids[0] === round.golfer_id &&
          p.playing_handicap === round.golfer_playing_handicap &&
          p.holes.every(
            (h) =>
              h.gross_score === (round.holes.find((x) => x.number === h.number)?.gross_score || 0),
          )
        );
      })
    );
  }

  /** Shows the server's strokes and team scores; false if the preview is for older entries. */
  private applyPreview(preview: TournamentPreview): boolean {
    if (this.isReadOnly || !this.previewMatches(preview)) return false;
    preview.rounds.forEach((p, i) => {
      for (const hole of this.rounds[i].holes) {
        const previewHole = p.holes.find((h) => h.number === hole.number);
        if (previewHole) {
          hole.handicap_strokes = previewHole.handicap_strokes;
          hole.net_score = previewHole.net_score;
          hole.max_gross_score = previewHole.max_gross_score;
        }
      }
    });
    this.rounds = [...this.rounds];
    this.setTeamRounds(preview.team_rounds);
    return true;
  }

  private setTeamRounds(teamRounds: TournamentTeamRound[]): void {
    this.teamRounds.clear();
    for (const team of teamRounds) {
      const trackRound = this.rounds.find((r) => r.track_id === team.track_id);
      if (team.team_id === this.selectedTeam?.team_id && trackRound) {
        this.teamRounds.set(
          team.track_id,
          teamScoreRound(
            team,
            trackRound,
            this.selectedTeam.name,
            !!this.selectedTournamentData?.scramble,
          ),
        );
      }
    }
  }

  onSubmit(): void {
    if (!this.selectedTournamentData || this.rounds.length === 0) return;

    if (!this.isValid()) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Please enter valid scores for all holes.',
      });
      return;
    }

    const tournamentInput = this.tournamentInput();

    this.isSubmitting = true;
    this.tournamentsService.postRounds(tournamentInput).subscribe({
      next: () => {
        this.cdr.markForCheck();
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Scores posted successfully!',
        });
        // Refresh full tournament data to show updated submission status
        if (this.selectedTournamentInfo) {
          this.tournamentsService.getTournament(this.selectedTournamentInfo.id, {
            keepValue: true,
          });
        }
        this.selectedTeam = null;
        this.clearRounds();
      },
      error: (err) => {
        this.cdr.markForCheck();
        this.isSubmitting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to post scores. ' + (err.error?.detail || err.message),
        });
      },
    });
  }

  /** Every hole has a score, and the server's latest preview of them is valid. */
  isValid(): boolean {
    const preview = this.preview.value();
    return (
      this.rounds.length > 0 &&
      this.rounds.every((round) => round.holes.every((hole) => hole.gross_score > 0)) &&
      !!preview &&
      preview.is_valid &&
      this.previewMatches(preview)
    );
  }

  getGolferRounds(golferId: number): RoundData[] {
    return this.rounds.filter((r) => r.golfer_id === golferId);
  }

  getTrackTeamRound(trackId: number): RoundData | undefined {
    return this.teamRounds.get(trackId);
  }

  onRoundChange(): void {
    this.rounds = [...this.rounds];
    clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => this.requestPreview(), PREVIEW_DELAY_MS);
  }
}
