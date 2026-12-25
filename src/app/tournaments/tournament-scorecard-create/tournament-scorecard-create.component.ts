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
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SelectModule, SelectChangeEvent } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputText } from 'primeng/inputtext';
import { SelectButton } from 'primeng/selectbutton';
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
import { teamScoreRound } from '../team-round';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { tournamentFormat } from 'src/app/shared/event-details/event-details';
import { HoleResultData } from 'src/app/shared/hole-result.model';
import { HoleStepperComponent } from 'src/app/shared/score-entry/hole-stepper.component';
import { HoleStripComponent, StripHole } from 'src/app/shared/score-entry/hole-strip.component';
import {
  isOutOfRange,
  OUT_OF_RANGE,
  SCORE_BOX,
  scoresLeftText,
  typedScore,
} from 'src/app/shared/score-entry/score-entry';
import { thruLabel } from 'src/app/flights/flight-match-create/match-progress';
import {
  DraftRound,
  draftRound,
  restoreRound,
  ScoreDraftsService,
} from 'src/app/shared/score-entry/score-drafts.service';
import { DraftNoticeComponent } from 'src/app/shared/score-entry/draft-notice.component';

/** One nine of the card, in the order it's played: its track and holes. */
export interface CardNine {
  trackId: number;
  name: string;
  holes: HoleResultData[];
}

/** A row of the card: a golfer (or, in a scramble, the team) and its round on each nine. */
export interface CardRow {
  golferId: number;
  name: string;
  rounds: (RoundData | undefined)[];
}

/** The team's score over the holes every round has a score for (backend#488). */
export interface TeamSoFar {
  holes: number[];
  par: number;
  gross: number;
  net: number;
}

/** How long to wait after a score is typed before asking the server to score the card. */
export const PREVIEW_DELAY_MS = 300;

@Component({
  selector: 'app-tournament-scorecard-create',
  templateUrl: './tournament-scorecard-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    NgTemplateOutlet,
    FormsModule,
    SelectModule,
    ButtonModule,
    Dialog,
    InputText,
    SelectButton,
    TagModule,
    SkeletonModule,
    SectionErrorComponent,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    TableSkeletonComponent,
    HoleStepperComponent,
    HoleStripComponent,
    DraftNoticeComponent,
  ],
})
export class TournamentScorecardCreateComponent {
  private cdr = inject(ChangeDetectorRef);
  private tournamentsService = inject(TournamentsService);
  private seasonsService = inject(SeasonsService);
  private coursesService = inject(CoursesService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private drafts = inject(ScoreDraftsService);
  /** What was put back from scores saved on this device, for the notice. */
  restoredDraft: { count: number; savedAt: string } | null = null;
  private route = inject(ActivatedRoute);

  /** Phone tabs: pick a team, then enter its scores. */
  protected readonly tabs: DashboardTab[] = [
    { value: 'teams', label: 'Teams' },
    { value: 'scores', label: 'Scores' },
  ];
  protected readonly OUT_OF_RANGE = OUT_OF_RANGE;
  protected readonly SCORE_BOX = SCORE_BOX;
  protected readonly isOutOfRange = isOutOfRange;
  protected readonly tournamentFormat = tournamentFormat;
  /** The team's rounds as the server scored them, for the running score. */
  private teamProgress: TournamentTeamRound[] = [];
  /** Phone entry: the nine and the hole on it being entered. */
  currentNine = 0;
  currentHole = 0;
  showHandicaps = false;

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
    this.selectTeam(event.value);
  }

  /** A team picked from the list: its card, and on a phone the Scores tab. */
  pickTeam(team: TournamentTeam): void {
    this.selectTeam(team);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: 'scores' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private selectTeam(team: TournamentTeam | null): void {
    this.selectedTeam = team;
    this.currentNine = 0;
    this.currentHole = 0;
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
    this.teamProgress = [];
    this.restoredDraft = null;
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
    this.restoreDraft();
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
    this.teamProgress = teamRounds.filter((t) => t.team_id === this.selectedTeam?.team_id);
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
    const draftKey = this.draftKey();
    this.tournamentsService.postRounds(tournamentInput).subscribe({
      next: () => {
        this.cdr.markForCheck();
        this.isSubmitting = false;
        if (draftKey) {
          this.drafts.clear(draftKey);
        }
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
    this.saveDraft();
    this.rounds = [...this.rounds];
    clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(() => this.requestPreview(), PREVIEW_DELAY_MS);
  }

  // The card on screen (#411)

  isPosted(team: TournamentTeam): boolean {
    return (team.rounds?.length ?? 0) > 0;
  }

  get postedCount(): number {
    return this.teams.filter((t) => this.isPosted(t)).length;
  }

  /** The card's nines in order of play. */
  get nines(): CardNine[] {
    return this.uniqueTrackIds.map((trackId) => {
      const round = this.rounds.find((r) => r.track_id === trackId)!;
      return { trackId, name: round.track_name, holes: round.holes };
    });
  }

  /** One row per golfer (one for a scramble), with its round on each nine. */
  get rows(): CardRow[] {
    const nines = this.uniqueTrackIds;
    const golferIds = [...new Set(this.rounds.map((r) => r.golfer_id))];
    return golferIds.map((golferId) => {
      const rounds = nines.map((trackId) =>
        this.rounds.find((r) => r.golfer_id === golferId && r.track_id === trackId),
      );
      return { golferId, name: rounds.find((r) => r)!.golfer_name, rounds };
    });
  }

  /** The team line's name: "Best ball", "2 best balls", or "Team" for a sum; none in a scramble. */
  get teamLabel(): string {
    const data = this.selectedTournamentData;
    if (!data || data.scramble) {
      return '';
    }
    return data.bestball > 1
      ? `${data.bestball} best balls`
      : data.bestball === 1
        ? 'Best ball'
        : 'Team';
  }

  /** "Out" and "In" on two nines; one nine has only the total. */
  nineTotalLabel(index: number): string {
    return index === 0 ? 'Out' : 'In';
  }

  ninePar(nine: CardNine): number {
    return nine.holes.reduce((sum, h) => sum + h.par, 0);
  }

  /** A posted team's total over every nine. */
  get teamTotal(): number | null {
    const totals = this.teamProgress.map((t) => t.gross_score);
    return totals.length && totals.every((t) => t !== null)
      ? totals.reduce((sum, t) => sum! + t!, 0)
      : null;
  }

  get totalPar(): number {
    return this.nines.reduce((sum, n) => sum + this.ninePar(n), 0);
  }

  /** The strokes entered so far on a round. */
  roundTotal(round: RoundData | undefined): number {
    return round?.holes.reduce((sum, h) => sum + (h.gross_score || 0), 0) ?? 0;
  }

  rowTotal(row: CardRow): number {
    return row.rounds.reduce((sum, r) => sum + this.roundTotal(r), 0);
  }

  /** The team's score on a hole, once every round on it has one. */
  teamHole(trackId: number, number: number): number | null {
    const hole = this.teamProgress
      .find((t) => t.track_id === trackId)
      ?.holes.find((h) => h.number === number);
    return hole?.gross_score ?? null;
  }

  /** The team's score on a nine: its total once complete, else so far (backend#488). */
  teamNineTotal(trackId: number): number | null {
    const team = this.teamProgress.find((t) => t.track_id === trackId);
    return team?.gross_score ?? (team?.holes_complete?.length ? team.gross_score_so_far! : null);
  }

  /** The team's score over all nines so far; null if the API doesn't say (before backend#488). */
  get soFar(): TeamSoFar | null {
    if (
      this.teamProgress.length === 0 ||
      this.teamProgress.some((t) => t.holes_complete === undefined)
    ) {
      return null;
    }
    return this.teamProgress.reduce<TeamSoFar>(
      (sum, t) => ({
        holes: [...sum.holes, ...t.holes_complete!],
        par: sum.par + t.par_so_far!,
        gross: sum.gross + t.gross_score_so_far!,
        net: sum.net + t.net_score_so_far!,
      }),
      { holes: [], par: 0, gross: 0, net: 0 },
    );
  }

  /** "Team best ball", "Team scramble": what the running score is. */
  get soFarLabel(): string {
    return this.selectedTournamentData?.scramble
      ? 'Team scramble'
      : `Team ${this.teamLabel.toLowerCase()}`;
  }

  /** "Thru 5", "All 18 holes in", or "No holes yet". */
  get thru(): string {
    const soFar = this.soFar;
    if (!soFar) {
      return '';
    }
    const holes = this.nines.reduce((sum, n) => sum + n.holes.length, 0);
    if (soFar.holes.length === holes) {
      return `All ${holes} holes in`;
    }
    return thruLabel(soFar.holes, this.nines[0]?.holes[0]?.number ?? 1);
  }

  /** "E", "+3" or "−2": the team's gross score so far against par. */
  get toPar(): string {
    const soFar = this.soFar;
    if (!soFar || soFar.holes.length === 0) {
      return '';
    }
    const diff = soFar.gross - soFar.par;
    return diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `−${-diff}`;
  }

  get scoresTotal(): number {
    return this.rounds.reduce((sum, r) => sum + r.holes.length, 0);
  }

  get scoresLeft(): number {
    return this.rounds.reduce((sum, r) => sum + r.holes.filter((h) => !h.gross_score).length, 0);
  }

  get scoresLeftText(): string {
    return scoresLeftText(this.scoresLeft);
  }

  get hasOutOfRange(): boolean {
    return this.rounds.some((r) => r.holes.some((h) => isOutOfRange(h)));
  }

  /** A score typed in the laptop grid; a cleared box is no score yet. */
  setScore(hole: HoleResultData, value: number | string | null): void {
    hole.gross_score = typedScore(value);
    this.onRoundChange();
  }

  /** A playing handicap changed by hand; a cleared box goes back to the server's. */
  setHandicap(round: RoundData, value: number | string | null): void {
    round.golfer_playing_handicap =
      value === null || value === '' ? this.roundSources.get(round)?.computed : Number(value);
    this.onRoundChange();
  }

  /** The handicap the server computed, when it was changed by hand. */
  changedFrom(round: RoundData): number | null {
    const computed = this.roundSources.get(round)?.computed;
    return computed !== undefined && round.golfer_playing_handicap !== computed ? computed : null;
  }

  /** "Front, White tees, changed from 12": which round a handicap is for, and if it was changed. */
  handicapNote(round: RoundData): string {
    const parts = [`${round.tee_name} tees`];
    if (this.nines.length > 1) {
      parts.unshift(round.track_name);
    }
    const computed = this.changedFrom(round);
    if (computed !== null) {
      parts.push(`changed from ${computed}`);
    }
    return parts.join(', ');
  }

  /** Phone: the nines to switch between. */
  get nineOptions(): { label: string; value: number }[] {
    return this.nines.map((nine, i) => ({ label: nine.name, value: i }));
  }

  /** Phone: the current nine's holes, each with the team's score under it. */
  get stripHoles(): StripHole[] {
    const nine = this.nines[this.currentNine];
    return (nine?.holes ?? []).map((hole) => {
      const team = this.teamHole(nine.trackId, hole.number);
      return {
        number: hole.number,
        mark: team === null ? '' : String(team),
        label: team === null ? '' : `team score ${team}`,
      };
    });
  }

  /** Phone: the hole being entered. */
  get hole(): HoleResultData | undefined {
    return this.nines[this.currentNine]?.holes[this.currentHole];
  }

  /** Phone: a row's result on the hole being entered. */
  rowHole(row: CardRow): HoleResultData | undefined {
    return row.rounds[this.currentNine]?.holes[this.currentHole];
  }

  /** Phone: "54 so far, 10 handicap". */
  rowDetail(row: CardRow): string {
    const handicap = row.rounds[this.currentNine]?.golfer_playing_handicap;
    const total = `${this.rowTotal(row)} so far`;
    return handicap == null ? total : `${total}, ${handicap} handicap`;
  }

  get isLastHole(): boolean {
    const nines = this.nines;
    return (
      this.currentNine >= nines.length - 1 &&
      this.currentHole >= (nines[this.currentNine]?.holes.length ?? 1) - 1
    );
  }

  get isFirstHole(): boolean {
    return this.currentNine === 0 && this.currentHole === 0;
  }

  nextHole(): void {
    if (this.currentHole < (this.nines[this.currentNine]?.holes.length ?? 0) - 1) {
      this.currentHole++;
    } else if (this.currentNine < this.nines.length - 1) {
      this.currentNine++;
      this.currentHole = 0;
    }
  }

  previousHole(): void {
    if (this.currentHole > 0) {
      this.currentHole--;
    } else if (this.currentNine > 0) {
      this.currentNine--;
      this.currentHole = (this.nines[this.currentNine]?.holes.length ?? 1) - 1;
    }
  }

  selectNine(index: number): void {
    this.currentNine = index;
    this.currentHole = 0;
  }

  // Drafts: scores kept on this device until they're posted (#411)

  private draftKey(): string | null {
    const tournament = this.selectedTournamentData;
    const team = this.selectedTeam;
    return tournament && team ? `tournament:${tournament.id}:team:${team.team_id}` : null;
  }

  /** Fills the new card's empty holes, and any changed handicaps, from this device's draft. */
  private restoreDraft(): void {
    const key = this.draftKey();
    const draft = key ? this.drafts.load<DraftRound[]>(key) : null;
    this.restoredDraft = null;
    if (!draft) return;
    let count = 0;
    for (const round of this.rounds) {
      count += restoreRound(round, draft.data);
      const saved = draft.data.find(
        (d) => d.golfer_id === round.golfer_id && d.track_id === round.track_id,
      );
      if (saved?.playing_handicap !== undefined) {
        round.golfer_playing_handicap = saved.playing_handicap;
      }
    }
    this.restoredDraft = count ? { count, savedAt: draft.savedAt } : null;
    // On a phone, carry on from the first hole still missing a score
    const rows = this.rows;
    this.nines.some((nine, n) => {
      const hole = nine.holes.findIndex((_, i) =>
        rows.some((row) => row.rounds[n] && !row.rounds[n]!.holes[i]?.gross_score),
      );
      if (hole < 0) return false;
      this.currentNine = n;
      this.currentHole = hole;
      return true;
    });
  }

  private saveDraft(): void {
    const key = this.draftKey();
    if (!key || this.isReadOnly) return;
    const rounds = this.rounds
      .map((round) => {
        const scores = draftRound(round);
        const changed = this.changedFrom(round) !== null;
        if (!scores && !changed) return null;
        return {
          ...(scores ?? { golfer_id: round.golfer_id, track_id: round.track_id, holes: {} }),
          ...(changed ? { playing_handicap: round.golfer_playing_handicap! } : {}),
        };
      })
      .filter((r): r is DraftRound => r !== null);
    if (rounds.length) {
      this.drafts.save(key, rounds);
    } else {
      this.drafts.clear(key);
    }
  }

  /** Start over: clear the card's scores, put back the server's handicaps, and drop the draft. */
  discardDraft(): void {
    for (const round of this.rounds) {
      for (const hole of round.holes) hole.gross_score = 0;
      const computed = this.changedFrom(round);
      if (computed !== null) round.golfer_playing_handicap = computed;
    }
    const key = this.draftKey();
    if (key) this.drafts.clear(key);
    this.restoredDraft = null;
    this.onRoundChange();
  }
}
