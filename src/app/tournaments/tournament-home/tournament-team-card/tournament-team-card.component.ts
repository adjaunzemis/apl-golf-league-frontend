import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectButton } from 'primeng/selectbutton';

import { RoundData } from 'src/app/shared/round.model';
import { TournamentInfo, TournamentTeamRound } from 'src/app/shared/tournament.model';
import { HoleScoreComponent } from 'src/app/shared/hole-score/hole-score.component';
import { ScoreKind } from '../tournament-home';

/** A hole's column, or a track's total after its holes. */
interface CardColumn {
  key: string;
  label: string;
  trackId: number;
  /** A hole's number; none for a total. */
  hole?: number;
  par: number;
}

/** A score cell: a hole's score with its par, or a track's or the card's total. */
interface CardCell {
  key: string;
  score?: number | null;
  par: number;
  total: boolean;
}

interface CardRow {
  key: string;
  name: string;
  golferId?: number;
  /** The playing handicap, or the team line's format. */
  detail: string;
  cells: CardCell[];
  team: boolean;
}

let nextId = 0;

/**
 * A team's tournament scorecard (#398), compact for the page's panel: every hole in one row per
 * golfer, a total after each nine (Out and In), and the team's line from the server (#361). A
 * scramble has only the team's line. Hole scores are marked against par.
 */
@Component({
  selector: 'app-tournament-team-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  imports: [FormsModule, RouterLink, SelectButton, HoleScoreComponent],
  template: `
    <div class="flex flex-wrap items-center gap-2 px-4 pb-2">
      <span class="text-sm text-muted-color">{{ subtitle() }}</span>
      <span class="sr-only" [id]="kindLabelId">Scores</span>
      <p-selectbutton
        class="ml-auto"
        [options]="kinds"
        optionLabel="label"
        optionValue="value"
        [allowEmpty]="false"
        [ariaLabelledBy]="kindLabelId"
        [ngModel]="kind()"
        (ngModelChange)="kind.set($event)"
      />
    </div>
    <div class="overflow-x-auto px-2 pb-3">
      <table class="w-full text-sm tabular-nums">
        <thead>
          <tr class="text-[0.8125rem] text-muted-color">
            <th class="px-2 py-1.5 text-left font-medium">Golfer</th>
            @for (column of columns(); track column.key) {
              <th
                class="px-0.5 py-1.5 text-center font-medium"
                [class.font-semibold]="!column.hole"
              >
                {{ column.label }}
              </th>
            }
          </tr>
        </thead>
        <tbody>
          <tr class="border-t border-surface">
            <th class="px-2 py-1 text-left font-medium" scope="row">Par</th>
            @for (column of columns(); track column.key) {
              <td class="px-0.5 py-1 text-center" [class.font-semibold]="!column.hole">
                {{ column.par }}
              </td>
            }
          </tr>
          @for (row of rows(); track row.key) {
            <tr class="border-t border-surface" [class.bg-emphasis]="row.team">
              <th class="px-2 py-1 text-left font-normal sm:whitespace-nowrap" scope="row">
                @if (row.golferId !== undefined) {
                  <a
                    class="text-primary hover:underline"
                    routerLink="/golfer"
                    [queryParams]="{ id: row.golferId }"
                    >{{ row.name }}</a
                  >
                } @else {
                  <span class="font-semibold">{{ row.name }}</span>
                }
                @if (row.detail) {
                  <span class="ml-1 text-xs text-muted-color"
                    ><span class="sr-only">handicap </span>{{ row.detail }}</span
                  >
                }
              </th>
              @for (cell of row.cells; track cell.key) {
                <td class="px-0.5 py-1 text-center" [class.font-semibold]="cell.total">
                  @if (cell.total) {
                    {{ cell.score ?? '' }}
                  } @else {
                    <app-hole-score [score]="cell.score" [par]="cell.par" />
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class TournamentTeamCardComponent {
  readonly info = input.required<TournamentInfo>();
  /** The team's posted rounds; a scramble's round is listed once for each golfer. */
  readonly rounds = input.required<RoundData[]>();
  /** The team's score on each track, from the server (#361). */
  readonly teamRounds = input<TournamentTeamRound[]>([]);

  protected readonly kindLabelId = `team-card-kind-${nextId++}`;
  readonly kind = signal<ScoreKind>('gross');
  readonly kinds: { label: string; value: ScoreKind }[] = [
    { label: 'Gross', value: 'gross' },
    { label: 'Net', value: 'net' },
  ];

  /** One round per track for a scramble, which lists its round once for each golfer. */
  private readonly uniqueRounds = computed(() => {
    const all = this.rounds();
    return this.info().scramble
      ? all.filter((r, i) => all.findIndex((o) => o.round_id === r.round_id) === i)
      : all;
  });

  /** The tracks played, in the order of the team's rounds. */
  private readonly tracks = computed(() => {
    const tracks = new Map<number, RoundData>();
    for (const round of this.uniqueRounds()) {
      if (!tracks.has(round.track_id)) {
        tracks.set(round.track_id, round);
      }
    }
    return [...tracks.values()];
  });

  readonly subtitle = computed(() => {
    const first = this.uniqueRounds()[0];
    return first ? `${first.course_name}, ${first.tee_name} tees` : '';
  });

  /** "Best ball", "2 best balls" or "Scramble": the team line's name. */
  private readonly teamLabel = computed(() => {
    const info = this.info();
    if (info.scramble) {
      return 'Scramble';
    }
    return info.bestball > 1 ? `${info.bestball} best balls` : 'Best ball';
  });

  /** Each track's holes, then its total: Out and In on two nines, or Tot on one. */
  readonly columns = computed<CardColumn[]>(() => {
    const tracks = this.tracks();
    const totalLabel = (i: number) => (tracks.length === 2 ? (i === 0 ? 'Out' : 'In') : 'Tot');
    const columns = tracks.flatMap((round, i): CardColumn[] => [
      ...round.holes.map((hole) => ({
        key: `${round.track_id}-${hole.number}`,
        label: String(hole.number),
        trackId: round.track_id,
        hole: hole.number,
        par: hole.par,
      })),
      {
        key: `${round.track_id}-total`,
        label: totalLabel(i),
        trackId: round.track_id,
        par: round.holes.reduce((sum, hole) => sum + hole.par, 0),
      },
    ]);
    if (tracks.length > 2) {
      columns.push({
        key: 'total',
        label: 'Tot',
        trackId: -1,
        par: columns.filter((c) => !c.hole).reduce((sum, c) => sum + c.par, 0),
      });
    }
    return columns;
  });

  readonly rows = computed<CardRow[]>(() => {
    const kind = this.kind();
    const columns = this.columns();
    const pick = (hole: { gross_score: number | null; net_score: number | null }) =>
      kind === 'gross' ? hole.gross_score : hole.net_score;

    const golfers: CardRow[] = [];
    if (!this.info().scramble) {
      const byGolfer = new Map<number, RoundData[]>();
      for (const round of this.uniqueRounds()) {
        byGolfer.set(round.golfer_id, [...(byGolfer.get(round.golfer_id) ?? []), round]);
      }
      for (const [golferId, rounds] of byGolfer) {
        golfers.push({
          key: `golfer-${golferId}`,
          name: rounds[0].golfer_name,
          golferId,
          detail:
            rounds[0].golfer_playing_handicap === undefined
              ? ''
              : String(rounds[0].golfer_playing_handicap),
          team: false,
          cells: cells(columns, (trackId, hole) => {
            const round = rounds.find((r) => r.track_id === trackId);
            if (!round) {
              return undefined;
            }
            if (hole === undefined) {
              return kind === 'gross' ? round.gross_score : round.net_score;
            }
            const result = round.holes.find((h) => h.number === hole);
            return result ? pick(result) : undefined;
          }),
        });
      }
    }

    const teamRounds = this.teamRounds();
    const team: CardRow = {
      key: 'team',
      name: this.teamLabel(),
      detail: '',
      team: true,
      cells: cells(columns, (trackId, hole) => {
        const teamRound = teamRounds.find((t) => t.track_id === trackId);
        if (!teamRound) {
          return undefined;
        }
        if (hole === undefined) {
          return kind === 'gross' ? teamRound.gross_score : teamRound.net_score;
        }
        const result = teamRound.holes.find((h) => h.number === hole);
        return result ? pick(result) : undefined;
      }),
    };
    // A best-N team plays to N x par
    team.cells = team.cells.map((cell, i) => {
      const column = columns[i];
      const teamRound = teamRounds.find((t) => t.track_id === column.trackId);
      const teamHole = teamRound?.holes.find((h) => h.number === column.hole);
      return teamHole ? { ...cell, par: teamHole.par } : cell;
    });
    return teamRounds.length > 0 ? [...golfers, team] : golfers;
  });
}

/** A row's cells: each hole's score, each track's total and, past two tracks, the card's. */
function cells(
  columns: CardColumn[],
  score: (trackId: number, hole?: number) => number | null | undefined,
): CardCell[] {
  return columns.map((column) => {
    if (column.trackId === -1) {
      const totals = columns
        .filter((c) => !c.hole && c.trackId !== -1)
        .map((c) => score(c.trackId));
      const all = totals.every((t) => typeof t === 'number');
      return {
        key: column.key,
        score: all ? (totals as number[]).reduce((sum, t) => sum + t, 0) : undefined,
        par: column.par,
        total: true,
      };
    }
    return {
      key: column.key,
      score: score(column.trackId, column.hole),
      par: column.par,
      total: column.hole === undefined,
    };
  });
}
