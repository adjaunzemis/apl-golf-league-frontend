import {
  DoCheck,
  Component,
  OnInit,
  inject,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  computed,
  effect,
  untracked,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { FlightsService } from '../flights.service';
import { CoursesService } from '../../courses/courses.service';
import { FlightData, FlightGolfer, FlightInfo } from '../../shared/flight.model';
import { TeamData } from '../../shared/team.model';
import { TeamGolferData } from '../../shared/golfer.model';
import {
  HoleResultInput,
  MatchData,
  MatchHoleResult,
  MatchInput,
  MatchPreview,
  MatchSummary,
  MatchProgress,
  RoundInput,
} from '../../shared/match.model';
import { RoundData } from '../../shared/round.model';
import { Course } from '../../shared/course.model';
import { Track } from '../../shared/track.model';
import { computeTeePar, Tee } from '../../shared/tee.model';
import { HoleResultData } from '../../shared/hole-result.model';
import { MatchesService } from '../../matches/matches.service';
import { SeasonsService } from 'src/app/seasons/seasons.service';
import { SelectChangeEvent, Select } from 'primeng/select';
import { Button, ButtonDirective, ButtonLabel } from 'primeng/button';
import { InputText } from 'primeng/inputtext';
import { HoleStepperComponent } from 'src/app/shared/score-entry/hole-stepper.component';
import { HoleStripComponent, StripHole } from 'src/app/shared/score-entry/hole-strip.component';
import { isOutOfRange, OUT_OF_RANGE, typedScore } from 'src/app/shared/score-entry/score-entry';
import {
  DraftRound,
  draftRound,
  restoreRound,
  ScoreDraft,
  ScoreDraftsService,
} from 'src/app/shared/score-entry/score-drafts.service';
import { DraftNoticeComponent } from 'src/app/shared/score-entry/draft-notice.component';

/** A match's entry kept on this device: who played from which tees, and the scores so far. */
export interface MatchDraft {
  track_id: number;
  golfers: { team: 1 | 2; golfer: 1 | 2; golfer_id: number; tee_id: number }[];
  rounds: DraftRound[];
}
import { Tag } from 'primeng/tag';
import { DashboardComponent, DashboardTab } from 'src/app/shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from 'src/app/shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from 'src/app/shared/dashboard/page-header.component';
import { PanelComponent } from 'src/app/shared/dashboard/panel.component';
import { Dialog } from 'primeng/dialog';
import { DatePicker } from 'primeng/datepicker';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';
import { Skeleton } from 'primeng/skeleton';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

import { LoggerService } from 'src/app/shared/logger.service';
import { holeScoreState } from '../../shared/scorecard/hole-score';
import {
  formatPoints,
  isPosted,
  netLeadText,
  strokeHoles,
  thruLabel,
  winnerMark,
} from './match-progress';

/** A golfer's place on the card: team 1 or 2, golfer 1 or 2. */
export interface GolferSlot {
  team: 1 | 2;
  golfer: 1 | 2;
}

export const GOLFER_SLOTS: Record<1 | 2, GolferSlot[]> = {
  1: [
    { team: 1, golfer: 1 },
    { team: 1, golfer: 2 },
  ],
  2: [
    { team: 2, golfer: 1 },
    { team: 2, golfer: 2 },
  ],
};

@Component({
  selector: 'app-flight-match-create',
  templateUrl: './flight-match-create.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Button,
    ButtonDirective,
    ButtonLabel,
    Dialog,
    DatePicker,
    FormsModule,
    InputText,
    Select,
    Tag,
    NgClass,
    NgTemplateOutlet,
    RouterLink,
    ScorecardTitleLineComponent,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
    Skeleton,
    SectionErrorComponent,
    DashboardComponent,
    DashboardColumnComponent,
    HoleStepperComponent,
    HoleStripComponent,
    DraftNoticeComponent,
    PageHeaderComponent,
    PanelComponent,
  ],
})
export class FlightMatchCreateComponent implements OnInit, DoCheck {
  private log = inject(LoggerService).scoped('FlightMatchCreateComponent');
  private cdr = inject(ChangeDetectorRef);
  private drafts = inject(ScoreDraftsService);
  /** A draft for the picked match, waiting for its card to be drawn. */
  private pendingDraft: ScoreDraft<MatchDraft> | null = null;
  /** What was put back from a draft, for the notice. */
  restoredDraft: { count: number; savedAt: string } | null = null;
  private flightsService = inject(FlightsService);
  private coursesService = inject(CoursesService);
  private matchesService = inject(MatchesService);
  private seasonsService = inject(SeasonsService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  // One flag per request, so each part of the form waits only for its own data (#278)
  /** The season's flights and the chosen flight's data and substitutes, from FlightsService. */
  readonly flightList = this.flightsService.list;
  readonly flightData = this.flightsService.data;
  private readonly flightSubstitutes = this.flightsService.substitutes;
  /** The flight whose substitutes were last requested and not yet added to its teams. */
  private substitutesPendingFor: number | null = null;
  readonly loadingFlights = computed(
    () =>
      !this.seasons.error() &&
      (!this.requestedFlights() || (!this.flightList.value() && !this.flightList.error())),
  );
  /** The course list and the chosen course's details, from CoursesService. */
  readonly courseList = this.coursesService.courses;
  readonly courseDetails = this.coursesService.course;
  readonly loadingCourses = computed(() => !this.courseList.value() && !this.courseList.error());
  readonly loadingFlight = computed(() => this.flightData.loading());
  readonly loadingCourse = computed(() => this.courseDetails.loading());
  readonly loadingAny = computed(
    () =>
      this.loadingFlights() ||
      this.loadingCourses() ||
      this.loadingFlight() ||
      this.loadingCourse(),
  );
  isSubmittingRounds = false;

  /**
   * The server's preview of the generated scorecard (backend #434): playing handicaps, strokes,
   * team results on each hole and, once every score is valid, the points.
   */
  readonly matchPreview = this.matchesService.preview;
  /** Team gross, strokes and net on each hole, from the preview of the current scorecard */
  protected teamHoleResults: MatchHoleResult[] | undefined;
  private previewTimer: ReturnType<typeof setTimeout> | undefined;
  /** How long to wait after a score is entered before asking for a new preview */
  static readonly PREVIEW_DELAY_MS = 300;

  /** Matches are posted for the active season; loaded with the season list. */
  readonly seasons = this.seasonsService.seasons;

  showInstructions = false;

  selectedDate: Date = new Date();

  private flightId: number | null;
  /** Set once this page has asked for this season's flights; never offer another season's. */
  private readonly requestedFlights = signal(false);
  readonly flightOptions = computed(() =>
    this.requestedFlights() ? (this.flightList.value() ?? []) : [],
  );
  selectedFlightInfo: FlightInfo;

  selectedFlight: FlightData;

  substitutes: FlightGolfer[];

  readonly courseOptions = computed(() =>
    [...(this.courseList.value() ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
  );
  selectedCourseInfo: Course;

  selectedCourse: Course;
  selectedTrack: Track;

  private currentDate = new Date(); // new Date("2022-04-28T00:00:00-04:00"); // <-- test value
  weekOptions: string[] = [];

  selectedWeek = 1;
  selectedWeekMatches: MatchSummary[];

  selectedMatch: MatchData | MatchSummary | null;

  selectedTeam1: TeamData | null;
  selectedTeam1Golfer1: TeamGolferData | null;
  selectedTeam1Golfer1Tee: Tee | null;
  team1Golfer1Round: RoundData | null;
  selectedTeam1Golfer2: TeamGolferData | null;
  selectedTeam1Golfer2Tee: Tee | null;
  team1Golfer2Round: RoundData | null;

  selectedTeam2: TeamData | null;
  selectedTeam2Golfer1: TeamGolferData | null;
  selectedTeam2Golfer1Tee: Tee | null;
  team2Golfer1Round: RoundData | null;
  selectedTeam2Golfer2: TeamGolferData | null;
  selectedTeam2Golfer2Tee: Tee | null;
  team2Golfer2Round: RoundData | null;

  roundIdx = 0;

  constructor() {
    // List the active season's flights once the season list is in.
    effect(() => {
      const season = this.seasonsService.activeSeason();
      if (season) {
        untracked(() => this.getFlightOptions(season.year));
      }
    });

    // The flight list arrived: pick the flight named in the URL, if any
    effect(() => {
      const flights = this.flightOptions();
      untracked(() => {
        if (this.flightId && !this.selectedFlightInfo) {
          const flightInfo = flights.find((info) => info.id == this.flightId);
          if (flightInfo) {
            this.cdr.markForCheck();
            this.selectedFlightInfo = flightInfo;
            this.loadFlightData();
          }
        }
      });
    });

    // The chosen flight's data arrived (or reloaded after posting): set up teams and weeks.
    // It's copied, because the teams' golfer lists are sorted and get substitutes added.
    effect(() => {
      const data = this.flightData.value();
      untracked(() => {
        if (!data || data.id !== this.selectedFlightInfo?.id) return;
        this.cdr.markForCheck();
        this.selectedFlight = structuredClone(data);

        this.selectFlightHomeCourse();

        if (this.selectedFlight.teams) {
          for (const team of this.selectedFlight.teams) {
            team.golfers.sort((a, b) => {
              if (a.role < b.role) {
                return -1;
              } else if (a.role > b.role) {
                return 1;
              }

              if (a.golfer_name < b.golfer_name) {
                return -1;
              } else if (a.golfer_name > b.golfer_name) {
                return 1;
              }

              return 0;
            });
          }
        }

        this.substitutesPendingFor = this.selectedFlight.id;
        this.flightsService.getSubstitutes(this.selectedFlight.id);

        this.setWeekOptions();
        this.selectedWeek = this.determineCurrentWeek();
        this.setSelectedWeekMatches();

        this.clearSelectedTeam(1);
        this.clearSelectedTeam(2);
      });
    });

    // The flight's substitutes arrived: add them once to each team's golfer list
    effect(() => {
      const result = this.flightSubstitutes.value();
      untracked(() => {
        if (
          !result ||
          !this.selectedFlight ||
          this.substitutesPendingFor !== this.selectedFlight.id
        ) {
          return;
        }
        this.substitutesPendingFor = null;
        this.cdr.markForCheck();
        this.substitutes = [...result];
        this.substitutes.sort((a, b) => {
          if (a.name < b.name) {
            return -1;
          } else if (a.name > b.name) {
            return 1;
          }
          return 0;
        });

        // Add substitutes to each team golfer list
        if (this.substitutes.length > 0 && this.selectedFlight.teams) {
          for (const team of this.selectedFlight.teams) {
            for (const golfer of this.substitutes) {
              team.golfers.push({
                team_id: team.id,
                team_name: team.name,
                golfer_id: golfer.golfer_id,
                golfer_name: golfer.name,
                golfer_email: golfer.email,
                division_name: golfer.division,
                role: 'Substitute',
                handicap_index: golfer.handicap_index,
                year: team.year,
              });
            }
          }
        }
      });
    });

    // The flight's data may have arrived first, before its home course could be matched
    effect(() => {
      this.courseOptions();
      untracked(() => {
        if (this.selectedFlight && !this.selectedCourseInfo) {
          this.cdr.markForCheck();
          this.selectFlightHomeCourse();
        }
      });
    });

    // A preview arrived: show the server's handicaps, strokes and team results
    effect(() => {
      const preview = this.matchPreview.value();
      untracked(() => {
        if (preview && this.applyPreview(preview)) {
          this.cdr.markForCheck();
        }
      });
    });

    // The chosen course's details: start on its front nine
    effect(() => {
      const course = this.courseDetails.value();
      untracked(() => {
        if (course && course.id === this.selectedCourseInfo?.id) {
          this.cdr.markForCheck();
          this.selectedCourse = course;
          this.selectedTrack =
            course.tracks.find((track) => track.name.toLowerCase() === 'front') ??
            this.selectedTrack;
        }
      });
    });
  }

  editMode = true;

  protected readonly slots = GOLFER_SLOTS;
  protected readonly teamNums = [1, 2] as const;
  /** The choices the card was last drawn for; empty while something is missing. */
  private cardKey = '';
  private cardDate = 0;

  /**
   * There's no Generate button: whenever the golfers, tees or nine change, redraw the card (keeping
   * the scores entered), or clear it while something is missing. A new date only asks the server
   * for new handicaps.
   */
  ngDoCheck(): void {
    const key = this.checkValidSelections() ? this.choicesKey() : '';
    const date = new Date(this.selectedDate).getTime();
    if (key === this.cardKey) {
      if (key && date !== this.cardDate) {
        this.cardDate = date;
        this.onScoresChanged();
      }
      return;
    }
    this.cardKey = key;
    this.cardDate = date;
    // After this check: drawing the card asks the server for its strokes
    queueMicrotask(() => {
      if (key) {
        this.createMatchRounds();
      } else {
        this.clearMatchRounds();
      }
      this.cdr.markForCheck();
    });
  }

  private choicesKey(): string {
    const golfers = [...GOLFER_SLOTS[1], ...GOLFER_SLOTS[2]].map(
      (slot) => `${this.golfer(slot)?.golfer_id}:${this.tee(slot)?.id}`,
    );
    return [
      this.selectedMatch?.match_id,
      this.selectedCourse?.id,
      this.selectedTrack?.id,
      this.selectedTeam1?.id,
      this.selectedTeam2?.id,
      ...golfers,
    ].join('|');
  }

  /** Whether the card has every golfer's round. */
  get cardReady(): boolean {
    return !!(
      this.team1Golfer1Round &&
      this.team1Golfer2Round &&
      this.team2Golfer1Round &&
      this.team2Golfer2Round
    );
  }

  team(team: 1 | 2): TeamData | null {
    return team === 1 ? this.selectedTeam1 : this.selectedTeam2;
  }

  golfer({ team, golfer }: GolferSlot): TeamGolferData | null {
    if (team === 1) {
      return golfer === 1 ? this.selectedTeam1Golfer1 : this.selectedTeam1Golfer2;
    }
    return golfer === 1 ? this.selectedTeam2Golfer1 : this.selectedTeam2Golfer2;
  }

  tee({ team, golfer }: GolferSlot): Tee | null {
    if (team === 1) {
      return golfer === 1 ? this.selectedTeam1Golfer1Tee : this.selectedTeam1Golfer2Tee;
    }
    return golfer === 1 ? this.selectedTeam2Golfer1Tee : this.selectedTeam2Golfer2Tee;
  }

  round({ team, golfer }: GolferSlot): RoundData | null {
    if (team === 1) {
      return golfer === 1 ? this.team1Golfer1Round : this.team1Golfer2Round;
    }
    return golfer === 1 ? this.team2Golfer1Round : this.team2Golfer2Round;
  }

  /** The playing handicap the server gave this golfer, once the card is drawn. */
  handicap(slot: GolferSlot): number | undefined {
    return this.round(slot)?.golfer_playing_handicap;
  }

  // Score entry (#410)

  /** Phone tabs: pick a match, enter it hole by hole, then review and post. */
  protected readonly tabs: DashboardTab[] = [
    { value: 'matches', label: 'Matches' },
    { value: 'scores', label: 'Scores' },
    { value: 'review', label: 'Review' },
  ];
  protected readonly OUT_OF_RANGE = OUT_OF_RANGE;

  /** The hole shown on a phone, from 0. */
  currentHole = 0;
  /** The golfers, tees and handicaps dialog. */
  showGolfers = false;

  readonly isPosted = isPosted;
  readonly formatPoints = formatPoints;

  /** The week's matches that have been posted. */
  get postedCount(): number {
    return (this.selectedWeekMatches ?? []).filter(isPosted).length;
  }

  /** Picks a match from the list, and asks for its golfers. */
  pickMatch(match: MatchSummary): void {
    this.selectedMatch = match;
    this.onMatchSelected();
    this.currentHole = 0;
    this.showGolfers = !this.restoreDraftChoices(match);
    // On a phone, go on to the scores (the tab is ignored on wider screens)
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: 'scores' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** The card's holes, from the first golfer's round. */
  get cardHoles(): HoleResultData[] {
    return this.team1Golfer1Round?.holes ?? [];
  }

  /** The server's running score, once every golfer has a handicap (backend #488). */
  get progress(): MatchProgress | null {
    return this.cardReady ? (this.matchPreview.value()?.progress ?? null) : null;
  }

  /** Whether the server has scored the whole match. */
  get isFinal(): boolean {
    const preview = this.matchPreview.value();
    return this.cardReady && preview?.home_score != null && preview.away_score != null;
  }

  /** The match points so far, "3 – 2", or the final score once every hole is in. */
  get scoreSoFar(): string {
    const preview = this.matchPreview.value();
    if (this.isFinal && preview) {
      return `${formatPoints(preview.home_score!)} – ${formatPoints(preview.away_score!)}`;
    }
    const progress = this.progress;
    return progress
      ? `${formatPoints(progress.home_hole_points)} – ${formatPoints(progress.away_hole_points)}`
      : '–';
  }

  get thru(): string {
    if (this.isFinal) return 'Final';
    const progress = this.progress;
    return progress ? thruLabel(progress.holes_complete, this.cardHoles[0]?.number ?? 1) : '';
  }

  get netLead(): string {
    const progress = this.progress;
    if (this.isFinal || !progress || !this.selectedTeam1 || !this.selectedTeam2) return '';
    return netLeadText(progress, this.selectedTeam1.name, this.selectedTeam2.name);
  }

  /** The 2 net total points, once the match is final: the match points less the hole points. */
  netTotalPoints(team: 1 | 2): number | null {
    const preview = this.matchPreview.value();
    const progress = this.progress;
    if (!this.isFinal || !preview || !progress) return null;
    return team === 1
      ? preview.home_score! - progress.home_hole_points
      : preview.away_score! - progress.away_hole_points;
  }

  /** Whether a hole is in: every golfer has a valid score on it. */
  holeComplete(index: number): boolean {
    const number = this.cardHoles[index]?.number;
    const progress = this.progress;
    if (progress) return progress.holes_complete.includes(number);
    return [...GOLFER_SLOTS[1], ...GOLFER_SLOTS[2]].every((slot) => {
      const hole = this.round(slot)?.holes[index];
      return !!hole && holeScoreState(hole) === 'valid';
    });
  }

  /** The winner's mark for a hole that's in. */
  holeWinner(index: number): string {
    return this.holeComplete(index) ? winnerMark(this.teamHoleResults?.[index]) : '';
  }

  /** "Par Breakers won hole 2", for screen readers. */
  holeWinnerText(index: number): string {
    const result = this.teamHoleResults?.[index];
    if (!this.holeComplete(index) || !result) return '';
    const hole = this.cardHoles[index]?.number;
    if (result.winner === 'Tie') return `Hole ${hole} halved`;
    const team = result.winner === 'Home' ? this.selectedTeam1 : this.selectedTeam2;
    return `${team?.name} won hole ${hole}`;
  }

  /** "gets 4 strokes, on holes 1, 4, 6, 9" for the team with the higher handicap. */
  teamStrokesText(team: 1 | 2): string {
    const results = this.teamHoleResults;
    if (!results) return '';
    const { total, holes } = strokeHoles(
      results,
      this.cardHoles.map((h) => h.number),
      team === 1,
    );
    if (total === 0) return '';
    const noun = total === 1 ? 'stroke' : 'strokes';
    return `gets ${total} ${noun}, on ${holes.length === 1 ? 'hole' : 'holes'} ${holes.join(', ')}`;
  }

  /** Team strokes on one hole, for the phone's hole view. */
  teamStrokesOnHole(team: 1 | 2, index: number): number {
    const result = this.teamHoleResults?.[index];
    if (!result) return 0;
    return team === 1 ? result.home_team_handicap_strokes : result.away_team_handicap_strokes;
  }

  /** A golfer's gross so far: the holes with a score. */
  roundTotal(round: RoundData | null): number {
    return round?.holes.reduce((sum, hole) => sum + (hole.gross_score || 0), 0) ?? 0;
  }

  /** How many hole scores are still to enter. */
  get scoresLeft(): number {
    return this.matchHoles()?.filter((hole) => !hole.gross_score).length ?? 0;
  }

  isOutOfRange(hole: HoleResultData): boolean {
    return isOutOfRange(hole);
  }

  /** A score typed in; a cleared box is no score yet. */
  setScore(hole: HoleResultData, value: number | string | null): void {
    hole.gross_score = typedScore(value);
    this.onScoresChanged();
  }

  /** The phone's hole strip: each hole with its winner. */
  get stripHoles(): StripHole[] {
    return this.cardHoles.map((hole, i) => ({
      number: hole.number,
      mark: this.holeWinner(i),
      label: this.holeWinnerText(i),
    }));
  }

  ngOnInit(): void {
    const paramsFlightId = this.route.snapshot.queryParamMap.get('flight_id');
    if (paramsFlightId) {
      this.flightId = Number(paramsFlightId);
    }

    this.seasonsService.getSeasons();
    this.getCourseOptions();
  }

  private getCourseOptions(): void {
    this.coursesService.getCourses();
  }

  /** Selects the selected flight's home course, if the course list has it, and loads its data. */
  private selectFlightHomeCourse(): void {
    const homeCourse = this.selectedFlight?.course?.toLowerCase();
    if (!homeCourse) return;
    const courseInfo = this.courseOptions().find((c) => c.name.toLowerCase() === homeCourse);
    if (courseInfo) {
      this.selectedCourseInfo = courseInfo;
      this.loadCourseData();
    }
  }

  onSelectedCourseChanged(selection: SelectChangeEvent): void {
    this.clearMatchRounds();
    this.selectedCourseInfo = selection.value as Course;
    this.loadCourseData();
  }

  private loadCourseData(): void {
    this.log.debug(
      `Selected course: ${this.selectedCourseInfo.name} (${this.selectedCourseInfo.year})`,
    );
    this.coursesService.getCourse(this.selectedCourseInfo.id);
  }

  onSelectedTrackChanged(selection: SelectChangeEvent): void {
    this.clearMatchRounds();
    this.selectedTrack = selection.value as Track;
    this.log.debug(
      `Selected track: ${this.selectedTrack.name} on course ${this.selectedCourse.name}`,
    );
    if (this.selectedTeam1Golfer1) {
      this.selectTeesForGolfer(this.selectedTeam1Golfer1, 1, 1);
    }
    if (this.selectedTeam1Golfer2) {
      this.selectTeesForGolfer(this.selectedTeam1Golfer2, 1, 2);
    }
    if (this.selectedTeam2Golfer1) {
      this.selectTeesForGolfer(this.selectedTeam2Golfer1, 2, 1);
    }
    if (this.selectedTeam2Golfer2) {
      this.selectTeesForGolfer(this.selectedTeam2Golfer2, 2, 2);
    }
  }

  private getFlightOptions(year: number): void {
    this.flightsService.getList(year);
    this.requestedFlights.set(true);
  }

  onSelectedFlightChanged(selection: SelectChangeEvent): void {
    this.clearMatchRounds();
    this.selectedFlightInfo = selection.value as FlightInfo;
    this.loadFlightData();
  }

  private loadFlightData(): void {
    this.log.debug(
      `Selected flight: ${this.selectedFlightInfo.name} (${this.selectedFlightInfo.year})`,
    );
    this.flightsService.getData(this.selectedFlightInfo.id);
  }

  onSelectedWeekChanged(selectedWeekChange: SelectChangeEvent): void {
    this.selectedWeek = parseInt((selectedWeekChange.value as string).split(' ')[0]);
    this.setSelectedWeekMatches();
    this.clearMatchRounds();
    this.clearSelectedTeam(1);
    this.clearSelectedTeam(2);
  }

  private determineCurrentWeek(): number {
    if (this.currentDate < this.selectedFlight.start_date) {
      return 1;
    } else {
      for (let week = this.selectedFlight.weeks; week > 1; week--) {
        const weekStartDate = new Date(this.selectedFlight.start_date);
        weekStartDate.setDate(weekStartDate.getDate() + (week - 1) * 7);
        if (this.currentDate >= weekStartDate) {
          return week;
        }
      }
    }
    return 1; // fall-through case, shouldn't be reachable
  }

  private setWeekOptions(): void {
    this.weekOptions = [];
    for (let week = 1; week <= this.selectedFlight.weeks; week++) {
      const weekStartDate = new Date(this.selectedFlight.start_date);
      weekStartDate.setDate(weekStartDate.getDate() + (week - 1) * 7);

      const nextWeekStartDate = new Date(weekStartDate);
      nextWeekStartDate.setDate(nextWeekStartDate.getDate() + 6);

      this.weekOptions.push(
        week +
          ': ' +
          weekStartDate.toLocaleString('default', { month: 'short' }) +
          ' ' +
          weekStartDate.getDate() +
          ' - ' +
          nextWeekStartDate.toLocaleString('default', { month: 'short' }) +
          ' ' +
          nextWeekStartDate.getDate(),
      );
    }
  }

  private setSelectedWeekMatches(): void {
    this.selectedMatch = null;

    this.selectedWeekMatches = [];
    if (this.selectedFlight.matches) {
      for (const match of this.selectedFlight.matches) {
        if (match.week === this.selectedWeek) {
          this.selectedWeekMatches.push(match);
        }
      }
    }
  }

  onMatchSelected() {
    this.clearSelectedTeam(1);
    this.clearSelectedTeam(2);
    if (this.selectedMatch && this.selectedFlight.teams) {
      for (const team of this.selectedFlight.teams) {
        if (team.id === this.selectedMatch.home_team_id) {
          this.selectedTeam1 = team;
        } else if (team.id === this.selectedMatch.away_team_id) {
          this.selectedTeam2 = team;
        }
      }
    }
  }

  onSelectedTeamChanged(selection: SelectChangeEvent, teamNum: number): void {
    this.selectedMatch = null;
    this.clearMatchRounds();
    this.clearSelectedTeam(teamNum);
    const selectedTeam = selection.value as TeamData;
    this.log.debug(`Selected team ${teamNum}: ${selectedTeam.name}`);
    if (teamNum === 1) {
      this.selectedTeam1 = selectedTeam;
    } else {
      this.selectedTeam2 = selectedTeam;
    }
  }

  onSelectedGolferChanged(selection: SelectChangeEvent, teamNum: number, golferNum: number): void {
    this.clearMatchRounds();
    const selectedGolfer = selection.value as TeamGolferData;
    this.log.debug(`Selected team ${teamNum} golfer ${golferNum}: ${selectedGolfer.golfer_name}`);
    if (golferNum === 1) {
      if (teamNum === 1) {
        this.selectedTeam1Golfer1 = selectedGolfer;
      } else {
        this.selectedTeam2Golfer1 = selectedGolfer;
      }
    } else {
      if (teamNum === 1) {
        this.selectedTeam1Golfer2 = selectedGolfer;
      } else {
        this.selectedTeam2Golfer2 = selectedGolfer;
      }
    }
    this.selectTeesForGolfer(selectedGolfer, teamNum, golferNum);
  }

  private selectTeesForGolfer(golfer: TeamGolferData, teamNum: number, golferNum: number): void {
    const golferTee = this.getTeeForDivision(golfer.division_name);
    if (golferTee !== undefined) {
      this.log.debug(`Selected tee for team ${teamNum} golfer ${golferNum}: ${golferTee.name}`);
      if (golferNum === 1) {
        if (teamNum === 1) {
          this.selectedTeam1Golfer1Tee = golferTee;
        } else {
          this.selectedTeam2Golfer1Tee = golferTee;
        }
      } else {
        if (teamNum === 1) {
          this.selectedTeam1Golfer2Tee = golferTee;
        } else {
          this.selectedTeam2Golfer2Tee = golferTee;
        }
      }
    }
  }

  private getTeeForDivision(name: string): Tee | undefined {
    for (const division of this.selectedFlight.divisions) {
      if (division.name.toLowerCase() === name.toLowerCase()) {
        for (const tee of this.selectedTrack.tees) {
          if (tee.id === division.primary_tee_id || tee.id === division.secondary_tee_id) {
            return tee;
          }
        }
      }
    }
    return undefined;
  }

  onSelectedTeeChanged(selection: SelectChangeEvent, teamNum: number, golferNum: number): void {
    this.clearMatchRounds();
    const selectedTee = selection.value as Tee;
    this.log.debug(`Selected tee for team ${teamNum} golfer ${golferNum}: ${selectedTee.name}`);
    if (golferNum === 1) {
      if (teamNum === 1) {
        this.selectedTeam1Golfer1Tee = selectedTee;
      } else {
        this.selectedTeam2Golfer1Tee = selectedTee;
      }
    } else {
      if (teamNum === 1) {
        this.selectedTeam1Golfer2Tee = selectedTee;
      } else {
        this.selectedTeam2Golfer2Tee = selectedTee;
      }
    }
  }

  checkValidSelections(): boolean {
    if (this.loadingAny()) {
      return false;
    }
    if (
      this.selectedCourse &&
      this.selectedTrack &&
      this.selectedTeam1 &&
      this.selectedTeam1Golfer1 &&
      this.selectedTeam1Golfer1Tee &&
      this.selectedTeam1Golfer2 &&
      this.selectedTeam1Golfer2Tee &&
      this.selectedTeam2 &&
      this.selectedTeam2Golfer1 &&
      this.selectedTeam2Golfer1Tee &&
      this.selectedTeam2Golfer2 &&
      this.selectedTeam2Golfer2Tee
    ) {
      if (!this.editMode || this.selectedMatch) {
        return true;
      }
    }
    return false;
  }

  async printScorecard() {
    window.print();
  }

  protected clearMatchRounds(): void {
    clearTimeout(this.previewTimer);
    this.teamHoleResults = undefined;
    this.team1Golfer1Round = null;
    this.team1Golfer2Round = null;
    this.team2Golfer1Round = null;
    this.team2Golfer2Round = null;
  }

  /** Copies the scores entered for a golfer onto their redrawn round, hole by hole. */
  private keepScores(previous: (RoundData | null)[]): void {
    for (const round of [
      this.team1Golfer1Round,
      this.team1Golfer2Round,
      this.team2Golfer1Round,
      this.team2Golfer2Round,
    ]) {
      const old = previous.find((p) => p?.golfer_id === round?.golfer_id);
      if (!round || !old) continue;
      for (const hole of round.holes) {
        const before = old.holes.find((h) => h.number === hole.number);
        if (before?.gross_score) hole.gross_score = before.gross_score;
      }
    }
  }

  createMatchRounds(): void {
    const previous = [
      this.team1Golfer1Round,
      this.team1Golfer2Round,
      this.team2Golfer1Round,
      this.team2Golfer2Round,
    ];
    if (
      this.selectedCourse &&
      this.selectedTrack &&
      this.selectedTeam1 &&
      this.selectedTeam1Golfer1 &&
      this.selectedTeam1Golfer1Tee &&
      this.selectedTeam1Golfer2 &&
      this.selectedTeam1Golfer2Tee &&
      this.selectedTeam2 &&
      this.selectedTeam2Golfer1 &&
      this.selectedTeam2Golfer1Tee &&
      this.selectedTeam2Golfer2 &&
      this.selectedTeam2Golfer2Tee
    ) {
      this.team1Golfer1Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam1Golfer1Tee,
        this.selectedTeam1,
        this.selectedTeam1Golfer1,
      );
      this.team2Golfer1Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam2Golfer1Tee,
        this.selectedTeam2,
        this.selectedTeam2Golfer1,
      );
      this.team1Golfer2Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam1Golfer2Tee,
        this.selectedTeam1,
        this.selectedTeam1Golfer2,
      );
      this.team2Golfer2Round = this.createRound(
        this.selectedCourse,
        this.selectedTrack,
        this.selectedTeam2Golfer2Tee,
        this.selectedTeam2,
        this.selectedTeam2Golfer2,
      );
      this.keepScores(previous);
      this.restoreDraftScores();
      this.teamHoleResults = undefined;
      this.matchesService.clearPreview();
      this.requestPreview();
    }
  }

  /** A score was entered: keep it on this device, and ask for a new preview once typing pauses. */
  onScoresChanged(): void {
    this.saveDraft();
    clearTimeout(this.previewTimer);
    this.previewTimer = setTimeout(
      () => this.requestPreview(),
      FlightMatchCreateComponent.PREVIEW_DELAY_MS,
    );
  }

  /** The four golfers' rounds, home team first, or undefined until the scorecard is generated */
  private matchRounds(): RoundData[] | undefined {
    const rounds = [
      this.team1Golfer1Round,
      this.team1Golfer2Round,
      this.team2Golfer1Round,
      this.team2Golfer2Round,
    ];
    return rounds.every((round) => round) ? (rounds as RoundData[]) : undefined;
  }

  /**
   * The four rounds (team 1's two, then team 2's) as the API takes them: the server computes
   * handicaps and points.
   */
  private roundInputs(rounds: RoundData[], team1: TeamData, team2: TeamData): RoundInput[] {
    return rounds.map((round, i) => ({
      team_id: i < 2 ? team1.id : team2.id,
      course_id: this.selectedCourse.id,
      track_id: this.selectedTrack.id,
      tee_id: round.tee_id,
      golfer_ids: [round.golfer_id],
      holes: round.holes.map((hole): HoleResultInput => ({
        hole_id: hole.hole_id,
        gross_score: hole.gross_score ?? 0,
      })),
    }));
  }

  private requestPreview(): void {
    clearTimeout(this.previewTimer);
    const rounds = this.matchRounds();
    if (!rounds || !this.selectedTeam1 || !this.selectedTeam2) return;
    this.matchesService.previewRounds({
      home_team_id: this.selectedTeam1.id,
      away_team_id: this.selectedTeam2.id,
      date_played: this.selectedDate,
      rounds: this.roundInputs(rounds, this.selectedTeam1, this.selectedTeam2),
    });
  }

  /**
   * Shows a preview, if it's for the rounds on the card: each golfer's playing handicap and strokes,
   * and the team results. Returns whether it was shown.
   */
  private applyPreview(preview: MatchPreview): boolean {
    const rounds = this.matchRounds();
    if (
      !rounds ||
      preview.rounds.length !== rounds.length ||
      preview.rounds.some(
        (p, i) => p.golfer_ids[0] !== rounds[i].golfer_id || p.tee_id !== rounds[i].tee_id,
      )
    ) {
      return false; // for a scorecard generated before this one
    }
    const updated = rounds.map((round, i) => {
      const previewRound = preview.rounds[i];
      const previewHoles = new Map(previewRound.holes.map((h) => [h.number, h]));
      const playingHandicap = previewRound.playing_handicap ?? undefined;
      const changed =
        round.golfer_playing_handicap !== playingHandicap ||
        round.holes.some((hole) => {
          const previewHole = previewHoles.get(hole.number);
          return (
            hole.handicap_strokes !== (previewHole?.handicap_strokes ?? 0) ||
            hole.max_gross_score !== previewHole?.max_gross_score
          );
        });
      // A new object only when the handicap changed, so a score being typed isn't redrawn
      return changed
        ? {
            ...round,
            golfer_playing_handicap: playingHandicap,
            holes: round.holes.map((hole) => ({
              ...hole,
              handicap_strokes: previewHoles.get(hole.number)?.handicap_strokes ?? 0,
              max_gross_score: previewHoles.get(hole.number)?.max_gross_score,
            })),
          }
        : round;
    });
    [
      this.team1Golfer1Round,
      this.team1Golfer2Round,
      this.team2Golfer1Round,
      this.team2Golfer2Round,
    ] = updated;
    this.teamHoleResults = preview.hole_results;
    return true;
  }

  getMatchTitle(): string {
    return this.selectedCourse.name + ' - ' + this.selectedTrack.name;
  }

  getMatchSubtitle(): string {
    return new Date(this.selectedDate).toLocaleDateString('en-us', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  getRounds(): RoundData[] {
    return [...this.getRoundsForTeam(1), ...this.getRoundsForTeam(2)];
  }

  getRoundsForTeam(teamNum: number): RoundData[] {
    const rounds: RoundData[] = [];
    if (teamNum === 1) {
      for (const round of [this.team1Golfer1Round, this.team1Golfer2Round]) {
        if (round !== null && round !== undefined) {
          rounds.push(round);
        }
      }
    } else {
      for (const round of [this.team2Golfer1Round, this.team2Golfer2Round]) {
        if (round !== null && round !== undefined) {
          rounds.push(round);
        }
      }
    }
    return rounds;
  }

  /**
   * A team's line on the card: its gross, and the strokes it gets from the other team, on each hole,
   * from the server's preview (zero strokes until it arrives).
   */
  getTeamRound(teamNum: number): RoundData {
    const teamGolferRounds = this.getRoundsForTeam(teamNum);
    const home = teamNum === 1;
    const holes = teamGolferRounds[0].holes.map((hole, holeIdx): HoleResultData => {
      const result = this.teamHoleResults?.[holeIdx];
      return {
        ...hole,
        hole_result_id: -1,
        round_id: -1,
        handicap_strokes: result
          ? home
            ? result.home_team_handicap_strokes
            : result.away_team_handicap_strokes
          : 0,
        gross_score: result
          ? home
            ? result.home_team_gross_score
            : result.away_team_gross_score
          : 0,
        adjusted_gross_score: 0,
        net_score: 0,
      };
    });
    // The team's handicap over the other team's: the sum of the server's playing handicaps
    const total = (rounds: RoundData[]) =>
      rounds.reduce((sum, round) => sum + (round.golfer_playing_handicap ?? 0), 0);
    const teamHandicap = total(teamGolferRounds) - total(this.getRoundsForTeam(home ? 2 : 1));

    const teamFirstRound = teamGolferRounds[0];
    const teamFirstRoundTee = home ? this.selectedTeam1Golfer1Tee : this.selectedTeam2Golfer1Tee;
    return {
      round_id: -1, // TODO: remove placeholder?
      team_id: teamFirstRound.team_id,
      date_played: this.selectedDate,
      round_type: 'Flight',
      golfer_id: -1,
      golfer_name: teamFirstRound.team_name ? teamFirstRound.team_name : 'n/a',
      golfer_playing_handicap: teamHandicap > 0 ? teamHandicap : undefined,
      team_name: teamFirstRound.team_name,
      course_id: this.selectedCourse.id,
      course_name: this.selectedCourse.name,
      track_id: this.selectedTrack.id,
      track_name: this.selectedTrack.name,
      tee_id: teamFirstRoundTee ? teamFirstRoundTee.id : -1,
      tee_name: teamFirstRoundTee ? teamFirstRoundTee.name : 'n/a',
      tee_gender: teamFirstRoundTee ? teamFirstRoundTee.gender : 'n/a',
      tee_rating: teamFirstRoundTee ? teamFirstRoundTee.rating : -1,
      tee_slope: teamFirstRoundTee ? teamFirstRoundTee.slope : -1,
      tee_par: teamFirstRoundTee ? computeTeePar(teamFirstRoundTee) : -1,
      tee_color: teamFirstRoundTee ? teamFirstRoundTee.color : 'n/a',
      gross_score: 0, // TODO: remove placeholder?
      adjusted_gross_score: 0, // TODO: remove placeholder?
      net_score: 0, // TODO: remove placeholder?
      holes,
    };
  }

  private createRound(
    course: Course,
    track: Track,
    tee: Tee,
    team: TeamData,
    golfer: TeamGolferData,
  ): RoundData {
    return {
      round_id: -1, // TODO: remove placeholder?
      team_id: team.id,
      date_played: this.selectedDate,
      round_type: 'Flight',
      golfer_id: golfer.golfer_id,
      golfer_name: golfer.golfer_name,
      golfer_playing_handicap: undefined, // from the server's preview
      team_name: team.name,
      course_id: course.id,
      course_name: course.name,
      track_id: track.id,
      track_name: track.name,
      tee_id: tee.id,
      tee_name: tee.name,
      tee_gender: tee.gender,
      tee_rating: tee.rating,
      tee_slope: tee.slope,
      tee_par: computeTeePar(tee),
      tee_color: tee.color,
      gross_score: 0, // TODO: remove placeholder?
      adjusted_gross_score: 0, // TODO: remove placeholder?
      net_score: 0, // TODO: remove placeholder?
      holes: this.createPlaceholderHoleResultDataForRound(tee),
    };
  }

  getRoundSubtitle(round: RoundData): string {
    return (
      round.tee_name +
      ' | Hcp: ' +
      (round.golfer_playing_handicap ? round.golfer_playing_handicap.toFixed(0) : '--')
    );
  }

  getTeamRoundSubtitle(teamNum: number): string {
    const teamRound = this.getTeamRound(teamNum);
    if (teamRound.golfer_playing_handicap === undefined || teamRound.golfer_playing_handicap <= 0) {
      return `Hcp Strokes: --`;
    }
    return `Hcp Strokes: ${teamRound.golfer_playing_handicap}`;
  }

  private createPlaceholderHoleResultDataForRound(tee: Tee): HoleResultData[] {
    const holeResultData: HoleResultData[] = [];
    for (const hole of tee.holes) {
      holeResultData.push({
        hole_result_id: -1, // TODO: remove placeholder?
        round_id: -1, // TODO: remove placeholder?
        tee_id: tee.id,
        hole_id: hole.id,
        number: hole.number,
        par: hole.par,
        yardage: hole.yardage,
        stroke_index: hole.stroke_index,
        handicap_strokes: 0, // from the server's preview
        gross_score: 0, // TODO: remove placeholder?
        adjusted_gross_score: 0, // TODO: remove placeholder?
        net_score: 0, // TODO: remove placeholder?
      });
    }
    return holeResultData;
  }

  postMatchRounds(): void {
    if (
      this.isMatchDataInvalid() ||
      !this.selectedFlight ||
      !this.selectedMatch ||
      !this.selectedCourse ||
      !this.selectedTrack ||
      !this.selectedWeek ||
      !this.selectedDate ||
      !this.selectedTeam1 ||
      !this.selectedTeam1Golfer1 ||
      !this.selectedTeam1Golfer1Tee ||
      !this.team1Golfer1Round ||
      !this.selectedTeam1Golfer2 ||
      !this.selectedTeam1Golfer2Tee ||
      !this.team1Golfer2Round ||
      !this.selectedTeam2 ||
      !this.selectedTeam2Golfer1 ||
      !this.selectedTeam2Golfer1Tee ||
      !this.team2Golfer1Round ||
      !this.selectedTeam2Golfer2 ||
      !this.selectedTeam2Golfer2Tee ||
      !this.team2Golfer2Round
    ) {
      // TODO: throw error
      this.log.error('Unable to post scores, incomplete or invalid data!');
      return;
    }
    const rounds = this.roundInputs(
      [
        this.team1Golfer1Round,
        this.team1Golfer2Round,
        this.team2Golfer1Round,
        this.team2Golfer2Round,
      ],
      this.selectedTeam1,
      this.selectedTeam2,
    );
    const matchInput: MatchInput = {
      match_id: this.selectedMatch.match_id,
      flight_id: this.selectedFlight.id,
      week: this.selectedWeek,
      date_played: this.selectedDate,
      rounds: rounds,
    };
    this.isSubmittingRounds = true;
    this.matchesService.postMatchRounds(matchInput).subscribe({
      next: () => {
        this.cdr.markForCheck();
        this.isSubmittingRounds = false;
        this.drafts.clear(this.draftKey(matchInput.match_id));
        this.restoredDraft = null;
        // Reload form data after successful submission
        this.loadFlightData();
      },
      // The error interceptor has shown the message. Show the scorecard again, with the scores
      // still entered, so the user can fix them and post again.
      error: () => {
        this.cdr.markForCheck();
        this.isSubmittingRounds = false;
      },
    });
  }

  /** The four golfers' holes, or undefined until the scorecard is generated */
  protected matchHoles(): HoleResultData[] | undefined {
    const rounds = [
      this.team1Golfer1Round,
      this.team1Golfer2Round,
      this.team2Golfer1Round,
      this.team2Golfer2Round,
    ];
    return rounds.every((round) => round) ? rounds.flatMap((round) => round!.holes) : undefined;
  }

  /** Some hole has no score yet: Post stays disabled, without an error (#345) */
  hasEmptyHoleScores(): boolean {
    return this.matchHoles()?.some((hole) => holeScoreState(hole) === 'empty') ?? false;
  }

  /** Some entered score is outside 1 to the maximum the API gave for its hole */
  hasOutOfRangeHoleScores(): boolean {
    return this.matchHoles()?.some((hole) => holeScoreState(hole) === 'out-of-range') ?? false;
  }

  isMatchDataInvalid(): boolean {
    const holes = this.matchHoles();
    if (!holes || holes.some((hole) => holeScoreState(hole) !== 'valid')) {
      return true;
    }

    // Check other entries for validity
    return (
      !this.selectedFlight ||
      !this.selectedMatch ||
      !this.selectedCourse ||
      !this.selectedTrack ||
      !this.selectedWeek ||
      !this.selectedDate ||
      !this.selectedTeam1 ||
      !this.selectedTeam1Golfer1 ||
      !this.selectedTeam1Golfer1Tee ||
      !this.team1Golfer1Round ||
      !this.selectedTeam1Golfer2 ||
      !this.selectedTeam1Golfer2Tee ||
      !this.team1Golfer2Round ||
      !this.selectedTeam2 ||
      !this.selectedTeam2Golfer1 ||
      !this.selectedTeam2Golfer1Tee ||
      !this.team2Golfer1Round ||
      !this.selectedTeam2Golfer2 ||
      !this.selectedTeam2Golfer2Tee ||
      !this.team2Golfer2Round
    );
  }

  private clearSelectedTeam(teamNum: number) {
    this.clearSelectedGolfer(teamNum, 1);
    this.clearSelectedGolfer(teamNum, 2);
    if (teamNum === 1) {
      this.selectedTeam1 = null;
    } else {
      this.selectedTeam2 = null;
    }
  }

  private clearSelectedGolfer(teamNum: number, golferNum: number) {
    this.clearSelectedGolferTees(teamNum, golferNum);
    if (teamNum === 1) {
      if (golferNum === 1) {
        this.selectedTeam1Golfer1 = null;
      } else {
        this.selectedTeam1Golfer2 = null;
      }
    } else {
      if (golferNum === 1) {
        this.selectedTeam2Golfer1 = null;
      } else {
        this.selectedTeam2Golfer2 = null;
      }
    }
  }

  private clearSelectedGolferTees(teamNum: number, golferNum: number) {
    this.clearMatchRounds();
    if (teamNum === 1) {
      if (golferNum === 1) {
        this.selectedTeam1Golfer1Tee = null;
      } else {
        this.selectedTeam1Golfer2Tee = null;
      }
    } else {
      if (golferNum === 1) {
        this.selectedTeam2Golfer1Tee = null;
      } else {
        this.selectedTeam2Golfer2Tee = null;
      }
    }
  }

  // Drafts: scores kept on this device until they're posted (#410)

  private draftKey(matchId: number): string {
    return `flight-match:${matchId}`;
  }

  /**
   * Picks the golfers and tees a saved draft of the match had, where they're still on the team and
   * the nine is the same; true if all four were put back, so the golfers dialog isn't needed.
   */
  private restoreDraftChoices(match: MatchSummary): boolean {
    this.restoredDraft = null;
    this.pendingDraft = this.drafts.load<MatchDraft>(this.draftKey(match.match_id));
    const draft = this.pendingDraft?.data;
    if (!draft) {
      return false;
    }
    let restored = 0;
    for (const choice of draft.golfers) {
      const team = choice.team === 1 ? this.selectedTeam1 : this.selectedTeam2;
      const golfer = team?.golfers.find((g) => g.golfer_id === choice.golfer_id);
      const tee =
        draft.track_id === this.selectedTrack?.id
          ? this.selectedTrack.tees.find((t) => t.id === choice.tee_id)
          : undefined;
      if (!golfer) continue;
      this.setGolfer(choice, golfer, tee ?? null);
      if (tee) restored++;
    }
    return restored === 4;
  }

  private setGolfer(slot: GolferSlot, golfer: TeamGolferData, tee: Tee | null): void {
    if (slot.team === 1 && slot.golfer === 1) {
      this.selectedTeam1Golfer1 = golfer;
      this.selectedTeam1Golfer1Tee = tee;
    } else if (slot.team === 1) {
      this.selectedTeam1Golfer2 = golfer;
      this.selectedTeam1Golfer2Tee = tee;
    } else if (slot.golfer === 1) {
      this.selectedTeam2Golfer1 = golfer;
      this.selectedTeam2Golfer1Tee = tee;
    } else {
      this.selectedTeam2Golfer2 = golfer;
      this.selectedTeam2Golfer2Tee = tee;
    }
  }

  /** Once the picked match's card is drawn, fills its empty holes from the draft. */
  private restoreDraftScores(): void {
    const pending = this.pendingDraft;
    if (!this.editMode || !pending) return;
    this.pendingDraft = null;
    const count = (this.matchRounds() ?? []).reduce(
      (sum, round) => sum + restoreRound(round, pending.data.rounds),
      0,
    );
    this.restoredDraft = count ? { count, savedAt: pending.savedAt } : null;
    // On a phone, carry on from the first hole still missing a score
    const rounds = this.matchRounds() ?? [];
    const next = rounds[0]?.holes.findIndex((_, i) => rounds.some((r) => !r.holes[i]?.gross_score));
    this.currentHole = next === undefined || next < 0 ? 0 : next;
  }

  private saveDraft(): void {
    const rounds = this.matchRounds();
    if (!this.editMode || !this.selectedMatch || !this.selectedTrack || !rounds) return;
    const key = this.draftKey(this.selectedMatch.match_id);
    const scores = rounds.map((r) => draftRound(r)).filter((r): r is DraftRound => r !== null);
    if (scores.length === 0) {
      this.drafts.clear(key);
      return;
    }
    this.drafts.save<MatchDraft>(key, {
      track_id: this.selectedTrack.id,
      golfers: [...GOLFER_SLOTS[1], ...GOLFER_SLOTS[2]].map((slot) => ({
        ...slot,
        golfer_id: this.golfer(slot)!.golfer_id,
        tee_id: this.tee(slot)!.id,
      })),
      rounds: scores,
    });
  }

  /** Start over: clear the card's scores and the draft. */
  discardDraft(): void {
    for (const round of this.matchRounds() ?? []) {
      for (const hole of round.holes) hole.gross_score = 0;
    }
    if (this.selectedMatch) {
      this.drafts.clear(this.draftKey(this.selectedMatch.match_id));
    }
    this.restoredDraft = null;
    this.onScoresChanged();
  }
}
