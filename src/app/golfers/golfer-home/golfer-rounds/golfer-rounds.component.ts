import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Table, TableModule } from 'primeng/table';

import { RoundData } from 'src/app/shared/round.model';
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

export type ScoringMode = 'gross' | 'net';

const HOLES = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * The Rounds panel of the golfer page (#395): one row per round with hole scores, the score, its
 * differential and whether it counts toward the current index. A row expands for tee, rating and
 * slope.
 */
@Component({
  selector: 'app-golfer-rounds',
  templateUrl: './golfer-rounds.component.html',
  styleUrl: './golfer-rounds.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe, TableModule, TableSkeletonComponent, SectionErrorComponent],
  host: { class: 'block' },
})
export class GolferRoundsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly rounds = input<RoundData[]>();
  readonly mode = input<ScoringMode>('gross');
  /** Score differentials by round id, from the handicap record. */
  readonly differentials = input<ReadonlyMap<number, number>>(new Map());
  /** The rounds behind the current handicap index. */
  readonly counting = input<ReadonlySet<number>>(new Set());

  protected readonly compactTable = compactTable;
  protected readonly holes = HOLES;
  /** Date, course, holes, score, to par, diff, counts, expand. */
  protected readonly columnCount = 7 + HOLES.length;

  protected holeScore(round: RoundData, hole: number): number | undefined {
    const result = round.holes[hole - 1];
    if (!result) {
      return undefined;
    }
    return this.mode() === 'net' ? result.net_score : result.gross_score;
  }

  /** Strokes against the hole's par, for the score marks. */
  protected holeToPar(round: RoundData, hole: number): number {
    const score = this.holeScore(round, hole);
    const par = round.holes[hole - 1]?.par;
    return score === undefined || par === undefined ? 0 : score - par;
  }

  protected score(round: RoundData): number {
    return this.mode() === 'net' ? round.net_score : round.gross_score;
  }

  protected toPar(round: RoundData): string {
    const diff = this.score(round) - round.tee_par;
    return diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
  }

  protected toggle(table: Table, round: RoundData, event: MouseEvent): void {
    if (!(event.target instanceof Element) || !event.target.closest('button, a')) {
      table.toggleRow(round, event);
    }
  }
}
