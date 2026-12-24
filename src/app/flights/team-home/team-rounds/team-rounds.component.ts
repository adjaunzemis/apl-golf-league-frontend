import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { Tooltip } from 'primeng/tooltip';

import { RoundData } from 'src/app/shared/round.model';
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

type ScoringMode = 'gross' | 'net';

let nextId = 0;

/**
 * The team's rounds, newest first (#394): every hole, the total and to par, with a golfer filter
 * and gross or net. Under par is circled, over par boxed, and two or more either way shaded.
 */
@Component({
  selector: 'app-team-rounds',
  templateUrl: './team-rounds.component.html',
  styleUrl: './team-rounds.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-col' },
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    Select,
    SelectButton,
    TableModule,
    Tooltip,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class TeamRoundsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly rounds = input<RoundData[]>();

  protected readonly compactTable = compactTable;
  protected readonly holes = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly scoringModeLabelId = `rounds-scoring-mode-${nextId++}`;

  readonly scoringMode = signal<ScoringMode>('gross');
  readonly scoringModes: { label: string; value: ScoringMode }[] = [
    { label: 'Gross', value: 'gross' },
    { label: 'Net', value: 'net' },
  ];
  /** Only this golfer's rounds; undefined for all. */
  readonly golfer = signal<number | undefined>(undefined);

  readonly golfers = computed(() => {
    const names = new Map<number, string>();
    for (const round of this.rounds() ?? []) {
      names.set(round.golfer_id, round.golfer_name);
    }
    return [...names]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  /** Newest first; `undefined` while loading. */
  readonly rows = computed(() => {
    const rounds = this.rounds();
    const golfer = this.golfer();
    return rounds
      ?.filter((round) => golfer === undefined || round.golfer_id === golfer)
      .sort(
        (a, b) =>
          new Date(b.date_played).getTime() - new Date(a.date_played).getTime() ||
          a.golfer_name.localeCompare(b.golfer_name),
      );
  });

  holeScore(round: RoundData, hole: number): number {
    const result = round.holes[hole - 1];
    return this.scoringMode() === 'net' ? result.net_score : result.gross_score;
  }

  /** Strokes from par on a hole: negative under, positive over. */
  holeToPar(round: RoundData, hole: number): number {
    return this.holeScore(round, hole) - round.holes[hole - 1].par;
  }

  roundScore(round: RoundData): number {
    return this.scoringMode() === 'net' ? round.net_score : round.gross_score;
  }

  roundToPar(round: RoundData): string {
    const toPar = this.roundScore(round) - round.tee_par;
    return toPar === 0 ? 'E' : toPar > 0 ? `+${toPar}` : `${toPar}`;
  }

  /** The course and tees, shown on hovering the date. */
  roundCourse(round: RoundData): string {
    return `${round.course_name} (${round.track_name}), ${round.tee_name} tees`;
  }
}
