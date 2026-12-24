import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  input,
  LOCALE_ID,
  signal,
  output,
} from '@angular/core';
import { formatNumber } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Checkbox } from 'primeng/checkbox';
import { Select } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { SelectButton } from 'primeng/selectbutton';
import { Tooltip } from 'primeng/tooltip';

import { FlightGolferStatistics, FlightStatistics } from 'src/app/shared/flight.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { PopoverButtonComponent } from 'src/app/shared/popover-button/popover-button.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import {
  cellText,
  columnClass,
  CompactColumn,
  headerClass,
  compactTable,
} from 'src/app/shared/compact-table/compact-table';

let nextId = 0;

type ScoringMode = 'gross' | 'net';

/** Columns a rostered golfer with no matches yet still has. */
const ROSTER_FIELDS = new Set<string>(['golfer_name', 'role', 'division_name', 'handicap_index']);
const ROLE_ORDER: Record<string, number> = { Captain: 0, Player: 1 };

interface StatisticsTab {
  value: string;
  label: string;
  columns: CompactColumn<GolferStatistics>[];
  /** Initial sort, highest first. */
  sortField?: keyof GolferStatistics;
}

@Component({
  selector: 'app-flight-statistics',
  templateUrl: './flight-statistics.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A container, so columns hide by the card's width, not the window's
  host: { class: '@container block' },
  imports: [
    FormsModule,
    RouterLink,
    Checkbox,
    Select,
    TableModule,
    SelectButton,
    PopoverButtonComponent,
    Tooltip,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class FlightStatisticsComponent {
  private readonly locale = inject(LOCALE_ID);

  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly statistics = input<FlightStatistics>();
  readonly matchCountLimit = input(3);
  readonly pagination = input(true);
  readonly hideSubstitutesToggle = input(false);
  /** The flight's teams: with them, a Team column and a team filter. */
  readonly teams = input<{ id: number; name: string }[]>([]);
  /**
   * A team's roster (#394): one row per golfer, matches or not, with role, division and index, in
   * roster order (captain first). Leaves out the filters.
   */
  readonly roster = input<TeamGolferData[]>();

  protected readonly compactTable = compactTable;
  protected readonly columnClass = columnClass;
  protected readonly headerClass = headerClass;
  protected readonly cellText = cellText;
  /** A dash, not zeros, in the stats of a golfer who hasn't played. */
  protected noStats(column: CompactColumn<GolferStatistics>, row: GolferStatistics): boolean {
    return !row.played && !ROSTER_FIELDS.has(column.field);
  }

  private readonly id = nextId++;
  protected readonly ids = {
    lowMatches: `stats-low-matches-${this.id}`,
    substitutes: `stats-substitutes-${this.id}`,
    team: `stats-team-${this.id}`,
    view: `stats-view-${this.id}`,
    scoringMode: `stats-scoring-mode-${this.id}`,
  };
  readonly scoringMode = signal<ScoringMode>('gross');
  readonly scoringModes: { label: string; value: ScoringMode }[] = [
    { label: 'Gross', value: 'gross' },
    { label: 'Net', value: 'net' },
  ];

  readonly showSubstitutes = signal(false);
  readonly filterLowMatchCount = signal(true);
  /** Only this team's golfers; undefined for all. */
  readonly team = signal<number | undefined>(undefined);

  readonly teamOptions = computed(() =>
    [...this.teams()].sort((a, b) => a.name.localeCompare(b.name)),
  );
  readonly hasFilters = computed(
    () =>
      !this.roster() &&
      (this.matchCountLimit() > 0 ||
        !this.hideSubstitutesToggle() ||
        this.teamOptions().length > 0),
  );
  /** How many filters differ from showing everyone (hiding golfers with few matches counts). */
  readonly filterCount = computed(
    () =>
      (this.matchCountLimit() > 0 && this.filterLowMatchCount() ? 1 : 0) +
      (!this.hideSubstitutesToggle() && this.showSubstitutes() ? 1 : 0) +
      (this.team() !== undefined ? 1 : 0),
  );

  /** The tab shown: General, Scoring or By hole type. */
  readonly view = signal('general');
  readonly activeTab = computed(
    () => this.tabs().find((tab) => tab.value === this.view()) ?? this.tabs()[0],
  );

  /** The three views, with column names for the scoring mode. */
  readonly tabs = computed<StatisticsTab[]>(() => {
    const mode = this.scoringMode();
    const decimal = (digits: string) => (value: number) => formatNumber(value, this.locale, digits);
    const signed = (value: number) => (value >= 0 ? '+' : '') + decimal('1.2-2')(value);
    const name: CompactColumn<GolferStatistics> = { field: 'golfer_name', label: 'Golfer' };
    const team: CompactColumn<GolferStatistics>[] =
      this.teams().length > 0 ? [{ field: 'team_name', label: 'Team', hideBelow: 'md' }] : [];
    const roster: CompactColumn<GolferStatistics>[] = this.roster()
      ? [
          { field: 'role', label: 'Role' },
          { field: 'division_name', label: 'Division', hideBelow: 'lg' },
          {
            field: 'handicap_index',
            label: 'Index',
            title: 'Handicap index',
            numeric: true,
            format: (row) =>
              row.handicap_index === undefined ? '–' : decimal('1.1-1')(row.handicap_index),
          },
        ]
      : [];
    // In roster order, not by points
    const sortField = (field: keyof GolferStatistics) => (this.roster() ? undefined : field);

    return [
      {
        value: 'general',
        label: 'General',
        sortField: sortField('avg_points_won'),
        columns: [
          name,
          ...team,
          ...roster,
          { field: 'num_matches', label: 'Mat', title: 'Matches', numeric: true },
          {
            field: 'points_won',
            label: 'Pts',
            title: 'Total points won',
            numeric: true,
            hideBelow: 'md',
            format: (row) => decimal('1.1-1')(row.points_won),
          },
          {
            field: 'avg_points_won',
            label: 'Avg pts',
            title: 'Average points won',
            numeric: true,
            format: (row) => decimal('1.2-2')(row.avg_points_won),
          },
          {
            field: 'avg_score',
            label: 'Avg',
            title: `Average ${mode} score`,
            numeric: true,
            format: (row) => decimal('1.2-2')(row.avg_score),
          },
          {
            field: 'avg_score_to_par',
            label: 'To par',
            title: `Average ${mode} score to par`,
            numeric: true,
            hideBelow: 'sm',
            format: (row) => signed(row.avg_score_to_par),
          },
        ],
      },
      {
        value: 'scoring',
        label: 'Scoring',
        columns: [
          name,
          { field: 'num_holes', label: 'Holes', numeric: true, hideBelow: 'xl' },
          { field: 'num_aces', label: 'Aces', numeric: true, hideBelow: '3xl' },
          {
            field: 'num_albatrosses',
            label: 'Dbl eag',
            title: 'Double eagles',
            numeric: true,
            hideBelow: '3xl',
          },
          { field: 'num_eagles', label: 'Eagles', numeric: true, hideBelow: 'lg' },
          { field: 'num_birdies', label: 'Birdies', numeric: true },
          { field: 'num_pars', label: 'Pars', numeric: true },
          { field: 'num_bogeys', label: 'Bogeys', numeric: true },
          {
            field: 'num_double_bogeys',
            label: 'Dbl bog',
            title: 'Double bogeys',
            numeric: true,
            hideBelow: 'sm',
          },
          { field: 'num_others', label: 'Others', numeric: true, hideBelow: 'md' },
        ],
      },
      {
        value: 'holes',
        label: 'By hole type',
        columns: [
          name,
          ...([3, 4, 5] as const).flatMap((par): CompactColumn<GolferStatistics>[] => [
            {
              field: `num_par_${par}_holes`,
              label: `Par ${par}s`,
              title: `Par ${par} holes played`,
              numeric: true,
              hideBelow: '4xl',
            },
            {
              field: `avg_par_${par}_score`,
              label: `Par ${par} avg`,
              title: `Average ${mode} score on par ${par}s`,
              numeric: true,
              format: (row) => decimal('1.2-2')(row[`avg_par_${par}_score`]),
            },
            {
              field: `avg_par_${par}_score`,
              label: `Par ${par} +/-`,
              title: `Average ${mode} score to par on par ${par}s`,
              numeric: true,
              hideBelow: 'xl',
              format: (row) => signed(row[`avg_par_${par}_score`] - par),
            },
          ]),
        ],
      },
    ];
  });

  /** A table row for a golfer's statistics, scored per the toggle; zeros if they have none. */
  private statisticsRow(
    golfer: FlightGolferStatistics | undefined,
    golferId: number,
  ): GolferStatistics {
    if (!golfer || golfer.num_matches === 0) {
      return {
        ...NO_SCORING,
        golfer_id: golferId,
        golfer_name: golfer?.golfer_name ?? '',
        golfer_team_id: golfer?.golfer_team_id ?? 0,
        golfer_team_role: golfer?.golfer_team_role ?? '',
        team_name: '',
        played: false,
        num_matches: 0,
        num_rounds: 0,
        num_holes: 0,
        num_par_3_holes: 0,
        num_par_4_holes: 0,
        num_par_5_holes: 0,
        points_won: 0,
        avg_points_won: 0,
      };
    }
    const golferScoring =
      this.scoringMode() === 'gross' ? golfer.gross_scoring : golfer.net_scoring;
    return {
      golfer_id: golfer.golfer_id,
      golfer_name: golfer.golfer_name,
      golfer_team_id: golfer.golfer_team_id,
      golfer_team_role: golfer.golfer_team_role,
      team_name: '',
      played: true,
      num_matches: golfer.num_matches,
      num_rounds: golfer.num_rounds,
      num_holes: golfer.num_holes,
      num_par_3_holes: golfer.num_par_3_holes,
      num_par_4_holes: golfer.num_par_4_holes,
      num_par_5_holes: golfer.num_par_5_holes,
      points_won: golfer.points_won,
      avg_points_won: golfer.avg_points_won,
      avg_score: golferScoring.avg_score,
      avg_score_to_par: golferScoring.avg_score_to_par,
      avg_par_3_score: golferScoring.avg_par_3_score,
      avg_par_4_score: golferScoring.avg_par_4_score,
      avg_par_5_score: golferScoring.avg_par_5_score,
      num_aces: golferScoring.num_aces,
      num_albatrosses: golferScoring.num_albatrosses,
      num_eagles: golferScoring.num_eagles,
      num_birdies: golferScoring.num_birdies,
      num_pars: golferScoring.num_pars,
      num_bogeys: golferScoring.num_bogeys,
      num_double_bogeys: golferScoring.num_double_bogeys,
      num_others: golferScoring.num_others,
    };
  }

  /** One row per golfer, filtered and scored per the toggles; `undefined` while loading. */
  readonly displayStatistics = computed<GolferStatistics[] | undefined>(() => {
    const statistics = this.statistics();
    if (!statistics) {
      return undefined;
    }
    const roster = this.roster();
    if (roster) {
      const byGolfer = new Map(statistics.golfers.map((golfer) => [golfer.golfer_id, golfer]));
      return [...roster]
        .sort(
          (a, b) =>
            (ROLE_ORDER[a.role] ?? 2) - (ROLE_ORDER[b.role] ?? 2) ||
            a.golfer_name.localeCompare(b.golfer_name),
        )
        .map((member) => ({
          ...this.statisticsRow(byGolfer.get(member.golfer_id), member.golfer_id),
          golfer_name: member.golfer_name,
          role: member.role,
          division_name: member.division_name,
          handicap_index: member.handicap_index ?? undefined,
        }));
    }
    const showSubstitutes = this.showSubstitutes();
    const filterLowMatchCount = this.filterLowMatchCount();
    const team = this.team();
    const teamNames = new Map(this.teams().map((t) => [t.id, t.name]));

    return statistics.golfers
      .filter((golfer) => showSubstitutes || golfer.golfer_team_role !== 'Substitute')
      .filter((golfer) => !filterLowMatchCount || golfer.num_matches >= this.matchCountLimit())
      .filter((golfer) => team === undefined || golfer.golfer_team_id === team)
      .map((golfer) => ({
        ...this.statisticsRow(golfer, golfer.golfer_id),
        team_name: teamNames.get(golfer.golfer_team_id) ?? '',
      }));
  });
}

/** A golfer with no matches yet: zeros, which the table shows as dashes. */
const NO_SCORING = {
  avg_score: 0,
  avg_score_to_par: 0,
  avg_par_3_score: 0,
  avg_par_4_score: 0,
  avg_par_5_score: 0,
  num_aces: 0,
  num_albatrosses: 0,
  num_eagles: 0,
  num_birdies: 0,
  num_pars: 0,
  num_bogeys: 0,
  num_double_bogeys: 0,
  num_others: 0,
};

export interface GolferStatistics {
  golfer_id: number;
  golfer_name: string;
  golfer_team_id: number;
  golfer_team_role: string;
  team_name: string;
  /** False for a rostered golfer with no matches yet. */
  played: boolean;
  role?: string;
  division_name?: string;
  handicap_index?: number;
  num_matches: number;
  num_rounds: number;
  num_holes: number;
  num_par_3_holes: number;
  points_won: number;
  avg_points_won: number;
  avg_score: number;
  avg_score_to_par: number;
  avg_par_3_score: number;
  num_par_4_holes: number;
  avg_par_4_score: number;
  num_par_5_holes: number;
  avg_par_5_score: number;
  num_aces: number;
  num_albatrosses: number;
  num_eagles: number;
  num_birdies: number;
  num_pars: number;
  num_bogeys: number;
  num_double_bogeys: number;
  num_others: number;
}
