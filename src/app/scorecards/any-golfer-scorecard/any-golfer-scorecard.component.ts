import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { DatePicker } from 'primeng/datepicker';
import { InputNumber } from 'primeng/inputnumber';
import { Popover } from 'primeng/popover';
import { Select } from 'primeng/select';
import { Skeleton } from 'primeng/skeleton';
import { ToggleSwitch } from 'primeng/toggleswitch';
import { NgTemplateOutlet } from '@angular/common';

import { CoursesService } from '../../courses/courses.service';
import { GolfersService } from '../../golfers/golfers.service';
import { ScorecardsService } from '../scorecards.service';
import { ScorecardModeComponent } from '../scorecard-mode.component';
import { Course } from '../../shared/course.model';
import { Golfer } from '../../shared/golfer.model';
import {
  PLAYING_HANDICAP_LIMITS,
  ScorecardPreview,
  ScorecardPreviewGolfer,
  ScorecardPreviewInput,
  ScorecardSide,
} from '../../shared/handicap.model';
import { HoleResultData } from '../../shared/hole-result.model';
import { RoundData } from '../../shared/round.model';
import { computeTeePar, Tee } from '../../shared/tee.model';
import { Track } from '../../shared/track.model';
import { DashboardComponent, DashboardTab } from '../../shared/dashboard/dashboard.component';
import { DashboardColumnComponent } from '../../shared/dashboard/dashboard-column.component';
import { PageHeaderComponent } from '../../shared/dashboard/page-header.component';
import { PanelComponent } from '../../shared/dashboard/panel.component';
import { SectionErrorComponent } from '../../shared/section-error/section-error.component';
import { ScorecardTitleLineComponent } from '../../shared/scorecard/scorecard-title-line/scorecard-title-line.component';
import { ScorecardHoleLineComponent } from '../../shared/scorecard/scorecard-hole-line/scorecard-hole-line.component';
import { ScorecardTeeInfoComponent } from '../../shared/scorecard/scorecard-tee-info/scorecard-tee-info.component';
import { ScorecardScoreLineComponent } from '../../shared/scorecard/scorecard-score-line/scorecard-score-line.component';

/** The most golfers on a card. */
export const MAX_GOLFERS = 4;

/** A row of the Golfers list: who, on which tee, and a handicap typed in for the card. */
export interface CardGolfer {
  /** Keeps a row's controls when another row is removed. */
  key: number;
  golfer?: Golfer;
  tee?: Tee;
  /** Typed in for the card, in place of the calculated one; null for the calculated one. */
  handicap: number | null;
}

/** A team on a two-team card: its golfers' rows and its line's strokes. */
interface CardTeam {
  name: string;
  side: ScorecardSide;
  rounds: RoundData[];
  line: RoundData;
}

/**
 * Print a scorecard for any golfers (#409): up to four golfers from the whole league, on any team
 * or none, each on their own tee. Handicaps start at the calculated ones and can be changed for the
 * card; four golfers can play as two teams. The strokes come from the server
 * (`POST handicaps/scorecard-preview`), and nothing is saved.
 */
@Component({
  selector: 'app-any-golfer-scorecard',
  templateUrl: './any-golfer-scorecard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    NgTemplateOutlet,
    Button,
    DatePicker,
    InputNumber,
    Popover,
    Select,
    Skeleton,
    ToggleSwitch,
    DashboardComponent,
    DashboardColumnComponent,
    PageHeaderComponent,
    PanelComponent,
    SectionErrorComponent,
    ScorecardModeComponent,
    ScorecardTitleLineComponent,
    ScorecardHoleLineComponent,
    ScorecardTeeInfoComponent,
    ScorecardScoreLineComponent,
  ],
})
export class AnyGolferScorecardComponent {
  private readonly coursesService = inject(CoursesService);
  private readonly golfersService = inject(GolfersService);
  private readonly scorecardsService = inject(ScorecardsService);

  protected readonly tabs: DashboardTab[] = [
    { value: 'golfers', label: 'Golfers' },
    { value: 'card', label: 'Card' },
  ];
  protected readonly maxGolfers = MAX_GOLFERS;
  protected readonly limits = PLAYING_HANDICAP_LIMITS;

  readonly courseList = this.coursesService.courses;
  readonly courseDetails = this.coursesService.course;
  readonly allGolfers = this.golfersService.allGolfers;
  readonly preview = this.scorecardsService.preview;

  readonly courseOptions = computed(() =>
    [...(this.courseList.value() ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
  );
  readonly golferOptions = computed(() =>
    [...(this.allGolfers.value() ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
  );

  readonly selectedCourseInfo = signal<Course | undefined>(undefined);
  /** The chosen course's tracks and tees, once they've loaded. */
  readonly course = computed(() => {
    const course = this.courseDetails.value();
    return course && course.id === this.selectedCourseInfo()?.id ? course : undefined;
  });
  private readonly selectedTrackId = signal<number | undefined>(undefined);
  /** The chosen nine; the front nine until another is picked. */
  readonly track = computed<Track | undefined>(() => {
    const tracks = this.course()?.tracks ?? [];
    return (
      tracks.find((t) => t.id === this.selectedTrackId()) ??
      tracks.find((t) => t.name.toLowerCase() === 'front') ??
      tracks[0]
    );
  });
  readonly date = signal(new Date());

  private nextKey = 1;
  readonly rows = signal<CardGolfer[]>([{ key: 0, handicap: null }]);
  /** Play the four golfers as two teams: the first two against the last two. */
  readonly twoTeams = signal(false);

  /** The rows with a golfer, each on a tee of the chosen nine. */
  readonly chosen = computed(() =>
    this.rows()
      .filter((row) => row.golfer)
      .map((row) => ({ ...row, tee: this.teeOnTrack(row.tee) })),
  );
  readonly canPlayAsTeams = computed(() => this.chosen().length === MAX_GOLFERS);
  readonly playsAsTeams = computed(() => this.twoTeams() && this.canPlayAsTeams());

  /** What the server is asked for; undefined while there's no nine or no golfer. */
  readonly previewInput = computed<ScorecardPreviewInput | undefined>(
    () => {
      const chosen = this.chosen();
      if (!this.track() || !chosen.length || chosen.some((row) => !row.tee)) {
        return undefined;
      }
      const teams = this.playsAsTeams();
      return {
        date_played: this.date(),
        golfers: chosen.map((row, i) => ({
          golfer_id: row.golfer!.id,
          tee_id: row.tee!.id,
          playing_handicap: row.handicap,
          side: teams ? (i < 2 ? 'A' : 'B') : null,
        })),
      };
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );

  /** The latest preview, if it's for the nine on screen. */
  readonly shownPreview = computed<ScorecardPreview | undefined>(() => {
    const preview = this.preview.value();
    return this.previewInput() && preview?.track_id === this.track()?.id ? preview : undefined;
  });

  /** The card's golfer rows and, on a two-team card, the teams, from the shown preview. */
  readonly card = computed(() => {
    const preview = this.shownPreview();
    const track = this.track();
    const course = this.course();
    if (!preview || !track || !course) {
      return undefined;
    }
    const rounds = preview.golfers.map((golfer) => this.golferRound(golfer, course, track));
    let teams: CardTeam[] | undefined;
    if (preview.side_holes.length) {
      const names: Record<ScorecardSide, string> = { A: 'Team 1', B: 'Team 2' };
      teams = (['A', 'B'] as const).map((side) => ({
        name: names[side],
        side,
        rounds: rounds.filter((_, i) => preview.golfers[i].side === side),
        line: this.teamRound(names[side], side, preview, rounds, course, track),
      }));
    }
    return { rounds, teams };
  });

  constructor() {
    this.coursesService.getCourses();
    this.golfersService.getAllGolfers();

    // Ask for the card's strokes whenever its golfers, tees, handicaps, teams or date change
    effect(() => {
      const input = this.previewInput();
      untracked(() => {
        if (input) {
          this.scorecardsService.previewScorecard(input);
        } else {
          this.scorecardsService.clearPreview();
        }
      });
    });
  }

  // ── Choices ────────────────────────────────────────────────────────────────

  selectCourse(course: Course | null): void {
    this.selectedCourseInfo.set(course ?? undefined);
    this.selectedTrackId.set(undefined);
    if (course) {
      this.coursesService.getCourse(course.id);
    }
  }

  selectTrack(track: Track | null): void {
    this.selectedTrackId.set(track?.id);
  }

  /** Other rows' golfers can't be picked twice. */
  golferChoices(row: CardGolfer): Golfer[] {
    const taken = new Set(
      this.rows()
        .filter((other) => other.key !== row.key && other.golfer)
        .map((other) => other.golfer!.id),
    );
    return this.golferOptions().filter((golfer) => !taken.has(golfer.id));
  }

  /**
   * A new golfer keeps the row's tee (the nine's first tee until one is picked) and starts on the
   * calculated handicap.
   */
  selectGolfer(row: CardGolfer, golfer: Golfer | null): void {
    this.updateRow(row, { golfer: golfer ?? undefined, handicap: null });
  }

  selectTee(row: CardGolfer, tee: Tee): void {
    this.updateRow(row, { tee });
  }

  setHandicap(row: CardGolfer, handicap: number | null): void {
    this.updateRow(row, { handicap: handicap ?? null });
  }

  resetHandicap(row: CardGolfer): void {
    this.updateRow(row, { handicap: null });
  }

  addGolfer(): void {
    if (this.rows().length < MAX_GOLFERS) {
      this.rows.update((rows) => [...rows, { key: this.nextKey++, handicap: null }]);
    }
  }

  removeGolfer(row: CardGolfer): void {
    this.rows.update((rows) => {
      const left = rows.filter((other) => other.key !== row.key);
      return left.length ? left : [{ key: this.nextKey++, handicap: null }];
    });
  }

  private updateRow(row: CardGolfer, changes: Partial<CardGolfer>): void {
    this.rows.update((rows) =>
      rows.map((other) => (other.key === row.key ? { ...other, ...changes } : other)),
    );
  }

  /**
   * The row's tee on the chosen nine: the same tee, or the one with its name and gender, or else
   * the nine's first tee.
   */
  teeOnTrack(tee: Tee | undefined): Tee | undefined {
    const tees = this.track()?.tees ?? [];
    return (
      tees.find((t) => t.id === tee?.id) ??
      tees.find((t) => t.name === tee?.name && t.gender === tee?.gender) ??
      tees[0]
    );
  }

  // ── Handicaps ──────────────────────────────────────────────────────────────

  /** The server's answer for a row, if it's for this golfer on this tee. */
  previewFor(row: CardGolfer): ScorecardPreviewGolfer | undefined {
    const tee = this.teeOnTrack(row.tee);
    return this.shownPreview()?.golfers.find(
      (golfer) => golfer.golfer_id === row.golfer?.id && golfer.tee_id === tee?.id,
    );
  }

  /** The handicap shown in a row: the one typed in, or else the calculated one. */
  handicapShown(row: CardGolfer): number | null {
    return row.handicap ?? this.previewFor(row)?.calculated_playing_handicap ?? null;
  }

  /** The calculated handicap, when the row's handicap was changed from it; else undefined. */
  changedFrom(row: CardGolfer): number | null | undefined {
    const calculated = this.previewFor(row)?.calculated_playing_handicap;
    if (row.handicap === null || calculated === undefined || row.handicap === calculated) {
      return undefined;
    }
    return calculated;
  }

  firstName(row: CardGolfer): string {
    const name = row.golfer?.name ?? '';
    return `${name.split(' ')[0]}’s`;
  }

  // ── The card ───────────────────────────────────────────────────────────────

  get cardTitle(): string {
    const course = this.course();
    const track = this.track();
    return course && track ? `${course.name}, ${track.name}` : 'Scorecard';
  }

  cardSubtitle(): string {
    return this.date().toLocaleDateString('en-us', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  roundSubtitle(round: RoundData): string {
    const handicap = round.golfer_playing_handicap;
    return `${round.tee_name} | Hcp: ${handicap === undefined ? '--' : handicap}`;
  }

  teamSubtitle(team: CardTeam): string {
    const strokes = team.line.golfer_playing_handicap;
    return `Hcp Strokes: ${strokes ? strokes : '--'}`;
  }

  printScorecard(): void {
    window.print();
  }

  private golferRound(golfer: ScorecardPreviewGolfer, course: Course, track: Track): RoundData {
    const tee = track.tees.find((t) => t.id === golfer.tee_id);
    return {
      ...this.roundBase(course, track, tee),
      golfer_id: golfer.golfer_id,
      golfer_name: golfer.golfer_name,
      golfer_playing_handicap: golfer.playing_handicap ?? undefined,
      holes: golfer.holes.map((hole): HoleResultData => ({
        hole_result_id: -1,
        round_id: -1,
        tee_id: golfer.tee_id,
        hole_id: hole.hole_id,
        number: hole.number,
        par: hole.par,
        yardage: tee?.holes.find((h) => h.id === hole.hole_id)?.yardage ?? 0,
        stroke_index: hole.stroke_index,
        handicap_strokes: hole.handicap_strokes,
        gross_score: 0,
        adjusted_gross_score: 0,
        net_score: 0,
        max_gross_score: hole.max_strokes,
      })),
    };
  }

  /** A team's line: the strokes it gets for the match on each hole, from the server. */
  private teamRound(
    name: string,
    side: ScorecardSide,
    preview: ScorecardPreview,
    rounds: RoundData[],
    course: Course,
    track: Track,
  ): RoundData {
    const first = rounds[preview.golfers.findIndex((golfer) => golfer.side === side)];
    const strokes = preview.side_holes.map((hole) =>
      side === 'A' ? hole.side_a_strokes : hole.side_b_strokes,
    );
    const total = strokes.reduce((sum, s) => sum + s, 0);
    return {
      ...first,
      golfer_id: -1,
      golfer_name: name,
      team_name: name,
      golfer_playing_handicap: total > 0 ? total : undefined,
      course_id: course.id,
      track_id: track.id,
      holes: first.holes.map((hole, i) => ({ ...hole, handicap_strokes: strokes[i] ?? 0 })),
    };
  }

  private roundBase(course: Course, track: Track, tee: Tee | undefined) {
    return {
      round_id: -1,
      date_played: this.date(),
      round_type: 'Flight',
      course_id: course.id,
      course_name: course.name,
      track_id: track.id,
      track_name: track.name,
      tee_id: tee?.id ?? -1,
      tee_name: tee?.name ?? '',
      tee_gender: tee?.gender ?? '',
      tee_rating: tee?.rating ?? -1,
      tee_slope: tee?.slope ?? -1,
      tee_par: tee ? computeTeePar(tee) : -1,
      tee_color: tee?.color ?? '',
      gross_score: 0,
      adjusted_gross_score: 0,
      net_score: 0,
    };
  }
}
