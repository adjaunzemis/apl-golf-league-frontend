import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  LOCALE_ID,
  model,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonDirective, ButtonIcon } from 'primeng/button';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { clickRowLink, compactTable } from 'src/app/shared/compact-table/compact-table';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { FlightSeasonGridComponent } from '../flight-season-grid/flight-season-grid.component';
import {
  currentWeek,
  FlightTeamName,
  isPlayed,
  matchWeek,
  scheduleTeams,
  scoreText,
  teamSeason,
  weekRange,
  winner,
} from '../flight-home';

export type MatchesView = 'week' | 'season';

/** A row of the week's list: a match, or a team with a bye. */
let nextId = 0;

type WeekRow = { match: MatchSummary; bye?: never } | { match?: never; bye: FlightTeamName };

/**
 * A flight's matches (#393): one week at a time, opening on the current week, or the full season.
 * A played match's score links to its scorecard (`?match=<id>` on the flight page), and the whole
 * row clicks that link. Unplayed matches aren't links.
 */
@Component({
  selector: 'app-flight-matches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  imports: [
    FormsModule,
    RouterLink,
    ButtonDirective,
    ButtonIcon,
    Select,
    SelectButton,
    TableModule,
    Tag,
    FlightSeasonGridComponent,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  template: `
    <div class="flex flex-wrap items-center gap-2 px-4 pb-2">
      <span class="sr-only" [id]="viewLabelId">Show</span>
      @if (view() === 'week') {
        <div class="flex min-w-0 flex-1 basis-64 gap-2 @md:flex-none @md:basis-80">
          <button
            pButton
            type="button"
            class="m-0"
            aria-label="Previous week"
            [disabled]="!schedule() || week() <= 1"
            (click)="week.set(week() - 1)"
          >
            <i pButtonIcon class="pi pi-angle-left"></i>
          </button>
          <p-select
            class="min-w-0 flex-1"
            ariaLabel="Week"
            [options]="weekOptions()"
            optionLabel="label"
            optionValue="value"
            [ngModel]="week()"
            (ngModelChange)="week.set($event)"
            [disabled]="!schedule()"
            placeholder="Week"
          />
          <button
            pButton
            type="button"
            class="m-0"
            aria-label="Next week"
            [disabled]="!schedule() || week() >= weeks()"
            (click)="week.set(week() + 1)"
          >
            <i pButtonIcon class="pi pi-angle-right"></i>
          </button>
        </div>
      } @else if (teams().length > 0) {
        <p-select
          class="@3xl:hidden"
          ariaLabel="Team"
          [options]="teams()"
          optionLabel="name"
          optionValue="id"
          [ngModel]="seasonTeamId()"
          (ngModelChange)="seasonTeamId.set($event)"
        />
      }
      <p-selectbutton
        class="@md:ml-auto"
        [options]="views"
        optionLabel="label"
        optionValue="value"
        [allowEmpty]="false"
        [ariaLabelledBy]="viewLabelId"
        [ngModel]="view()"
        (ngModelChange)="view.set($event)"
      />
    </div>

    @if (schedule(); as schedule) {
      @if (view() === 'week') {
        <p-table [dt]="compactTable" [value]="weekRows()" stripedRows>
          <ng-template #header>
            <tr class="sticky top-0 z-1">
              <th class="w-2/5 text-right text-[0.8125rem] font-medium">Home</th>
              <th class="text-center text-[0.8125rem] font-medium">Score</th>
              <th class="w-2/5 text-left text-[0.8125rem] font-medium">Away</th>
              <th class="w-8"><span class="sr-only">Scorecard</span></th>
            </tr>
          </ng-template>
          <ng-template #body let-row>
            @if (row.match; as match) {
              @if (isPlayed(match)) {
                <tr
                  class="cursor-pointer hover:bg-emphasis pointer-coarse:h-11"
                  [class.bg-highlight]="match.match_id === openMatchId()"
                  (click)="clickRowLink($event)"
                >
                  <td class="text-right" [class.font-semibold]="winner(match) === 'home'">
                    {{ match.home_team_name }}
                  </td>
                  <td class="text-center whitespace-nowrap tabular-nums">
                    <a
                      data-row-link
                      class="rounded-sm px-1 text-color hover:underline"
                      routerLink="."
                      [queryParams]="{ match: match.match_id }"
                      queryParamsHandling="merge"
                      [attr.aria-label]="
                        'Scorecard: ' +
                        match.home_team_name +
                        ' ' +
                        scoreText(match.home_score, match.away_score) +
                        ' ' +
                        match.away_team_name
                      "
                      >{{ scoreText(match.home_score, match.away_score) }}</a
                    >
                  </td>
                  <td class="text-left" [class.font-semibold]="winner(match) === 'away'">
                    {{ match.away_team_name }}
                  </td>
                  <td class="text-right text-muted-color">
                    <span class="pi pi-angle-right text-xs" aria-hidden="true"></span>
                  </td>
                </tr>
              } @else {
                <tr class="pointer-coarse:h-11">
                  <td class="text-right">{{ match.home_team_name }}</td>
                  <td class="text-center text-muted-color">vs</td>
                  <td class="text-left">{{ match.away_team_name }}</td>
                  <td></td>
                </tr>
              }
            } @else if (row.bye; as team) {
              <tr class="pointer-coarse:h-11">
                <td class="text-right">{{ team.name }}</td>
                <td class="text-center"><p-tag value="Bye" severity="secondary" /></td>
                <td></td>
                <td></td>
              </tr>
            }
          </ng-template>
          <ng-template #emptymessage>
            <tr>
              <td colspan="4" class="py-4 text-center text-muted-color">No matches this week</td>
            </tr>
          </ng-template>
        </p-table>
      } @else {
        <app-flight-season-grid
          class="hidden @3xl:block"
          [info]="schedule.info"
          [matches]="schedule.matches"
          [currentWeek]="thisWeek()"
        />
        <div class="@3xl:hidden">
          <p-table [dt]="compactTable" [value]="seasonRows()" stripedRows>
            <ng-template #header>
              <tr class="sticky top-0 z-1">
                <th class="text-left text-[0.8125rem] font-medium">Week</th>
                <th class="text-left text-[0.8125rem] font-medium">Opponent</th>
                <th class="text-right text-[0.8125rem] font-medium">Score</th>
              </tr>
            </ng-template>
            <ng-template #body let-row>
              <tr
                [class]="
                  row.score
                    ? 'cursor-pointer hover:bg-emphasis pointer-coarse:h-11'
                    : 'pointer-coarse:h-11'
                "
                [class.font-semibold]="row.week === thisWeek()"
                (click)="row.score && clickRowLink($event)"
              >
                <td class="whitespace-nowrap">
                  {{ row.week }}
                  <span class="text-muted-color">· {{ weekDay(row.week) }}</span>
                </td>
                <td>
                  @if (row.opponent) {
                    {{ row.home ? 'vs' : 'at' }} {{ row.opponent }}
                  } @else {
                    <p-tag value="Bye" severity="secondary" />
                  }
                </td>
                <td class="text-right whitespace-nowrap tabular-nums">
                  @if (row.score; as score) {
                    <a
                      data-row-link
                      class="text-color hover:underline"
                      routerLink="."
                      [queryParams]="{ match: row.match.match_id }"
                      queryParamsHandling="merge"
                      [attr.aria-label]="
                        'Week ' + row.week + ' scorecard, ' + scoreText(score[0], score[1])
                      "
                      >{{ scoreText(score[0], score[1]) }}</a
                    >
                  }
                </td>
              </tr>
            </ng-template>
          </p-table>
        </div>
      }
    } @else if (error()) {
      <app-section-error message="Couldn't load matches" (retry)="retry.emit()" />
    } @else {
      <app-table-skeleton class="block px-4 pb-3" [rows]="4" [cols]="3" label="Loading matches" />
    }
  `,
})
export class FlightMatchesComponent {
  private readonly locale = inject(LOCALE_ID);

  /** `undefined` while loading. */
  readonly info = input<FlightInfo>();
  /** `undefined` while loading. */
  readonly matches = input<MatchSummary[]>();
  /** Either request failed. */
  readonly error = input(false);
  readonly retry = output();
  /** The match whose scorecard is open, highlighted. */
  readonly openMatchId = input<number>();
  readonly today = input(new Date());
  /** Names for the weeks, e.g. a playoff's rounds, in place of "Week 2". */
  readonly weekNames = input<string[]>([]);
  /** List the teams that sit a week out; off for playoffs, where they're out. */
  readonly showByes = input(true);

  protected readonly viewLabelId = `matches-view-label-${nextId++}`;
  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;
  protected readonly isPlayed = isPlayed;
  protected readonly scoreText = scoreText;
  protected readonly winner = winner;

  protected readonly views: { label: string; value: MatchesView }[] = [
    { label: 'Week', value: 'week' },
    { label: 'Full season', value: 'season' },
  ];
  /** Week or full season; the flight page widens the panel for the season. */
  readonly view = model<MatchesView>('week');

  readonly schedule = computed(() => {
    const info = this.info();
    const matches = this.matches();
    return info && matches ? { info, matches } : undefined;
  });

  readonly weeks = computed(() => this.info()?.weeks ?? 0);
  readonly thisWeek = computed(() => {
    const info = this.info();
    return info ? currentWeek(info, this.today()) : 1;
  });
  /** The week shown: this week, until the player picks another; a new flight starts over. */
  readonly week = linkedSignal(() => this.thisWeek());

  readonly weekOptions = computed(() => {
    const info = this.info();
    if (!info) {
      return [];
    }
    return Array.from({ length: info.weeks }, (_, i) => ({
      value: i + 1,
      label: `${this.weekNames()[i] ?? `Week ${i + 1}`}, ${weekRange(info, i + 1, this.locale)}`,
    }));
  });

  readonly teams = computed(() => scheduleTeams(this.matches() ?? []));

  readonly weekRows = computed<WeekRow[]>(() => {
    const { matches, byes } = matchWeek(this.matches() ?? [], this.teams(), this.week());
    return [
      ...matches.map((match) => ({ match })),
      ...(this.showByes() ? byes.map((bye) => ({ bye })) : []),
    ];
  });

  /** The team whose season shows on a narrow panel: the first, until one is picked. */
  readonly seasonTeamId = linkedSignal(() => this.teams()[0]?.id);

  readonly seasonRows = computed(() => {
    const id = this.seasonTeamId();
    return id === undefined ? [] : teamSeason(this.matches() ?? [], id, this.weeks());
  });

  protected weekDay(week: number): string {
    const info = this.info();
    return info ? weekRange(info, week, this.locale).split(' to ')[0] : '';
  }
}
