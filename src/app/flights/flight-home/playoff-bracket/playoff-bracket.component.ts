import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectButton } from 'primeng/selectbutton';
import { Skeleton } from 'primeng/skeleton';

import { FlightInfo } from 'src/app/shared/flight.model';
import { MatchSummary } from 'src/app/shared/match.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { currentWeek, scoreText } from '../flight-home';
import { BracketEntry, BracketSlot, playoffBracket, slotPlayed } from './playoff-bracket';

let nextId = 0;

/**
 * A playoff flight's bracket (#417), in place of the standings. On a wide panel, a column per
 * round; on a narrow one, one round at a time with the next round underneath. A played match
 * opens its scorecard.
 */
@Component({
  selector: 'app-playoff-bracket',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    NgTemplateOutlet,
    FormsModule,
    RouterLink,
    SelectButton,
    Skeleton,
    SectionErrorComponent,
  ],
  host: { class: '@container flex min-h-0 flex-col' },
  template: `
    @if (rounds(); as rounds) {
      <!-- Wide: every round side by side, each match centred between the two it follows -->
      <div class="hidden min-h-0 flex-1 gap-4 overflow-auto px-4 pb-4 @2xl:flex">
        @for (round of rounds; track round.round) {
          <section class="flex min-w-48 flex-1 flex-col" [attr.aria-label]="round.name">
            <h3 class="mb-2 text-sm">
              <span class="font-semibold">{{ round.name }}</span>
              <span class="ml-1 text-muted-color">{{ round.date | date: 'MMM d' }}</span>
            </h3>
            <ul class="flex flex-1 flex-col justify-around gap-3">
              @for (slot of round.slots; track $index) {
                <li>
                  <ng-container *ngTemplateOutlet="matchCard; context: { $implicit: slot }" />
                </li>
              }
            </ul>
          </section>
        }
      </div>

      <!-- Narrow: one round, and the next one under it -->
      <div class="flex flex-col gap-3 px-4 pb-4 @2xl:hidden">
        <span class="sr-only" [id]="roundLabelId">Round</span>
        <p-selectbutton
          class="self-start"
          [options]="rounds"
          optionLabel="shortName"
          optionValue="round"
          [allowEmpty]="false"
          [ariaLabelledBy]="roundLabelId"
          [ngModel]="shownRound()"
          (ngModelChange)="shownRound.set($event)"
        />
        @for (round of shownRounds(); track round.round; let next = $index) {
          <section class="flex flex-col gap-2" [attr.aria-label]="round.name">
            <h3 class="flex items-baseline justify-between text-sm">
              <span class="font-semibold">{{ next ? 'Up next: ' + round.name : round.name }}</span>
              <span class="text-muted-color">{{ round.date | date: 'MMM d' }}</span>
            </h3>
            @for (slot of round.slots; track $index) {
              <ng-container *ngTemplateOutlet="matchCard; context: { $implicit: slot }" />
            }
          </section>
        }
      </div>
    } @else if (error()) {
      <app-section-error message="Couldn't load bracket" (retry)="retry.emit()" />
    } @else {
      <div class="flex gap-4 px-4 pb-4" role="status" aria-busy="true" aria-label="Loading bracket">
        @for (column of skeletonColumns; track $index) {
          <div class="flex flex-1 flex-col justify-around gap-3">
            @for (card of column; track card) {
              <p-skeleton height="4rem" />
            }
          </div>
        }
      </div>
    }

    <ng-template #matchCard let-slot>
      @if (played(slot)) {
        <a
          class="block rounded-lg border border-surface text-color hover:bg-emphasis"
          [class.bg-highlight]="slot.match.match_id === openMatchId()"
          routerLink="."
          [queryParams]="{ match: slot.match.match_id }"
          queryParamsHandling="merge"
          [attr.aria-label]="cardLabel(slot)"
        >
          <ng-container *ngTemplateOutlet="entries; context: { $implicit: slot }" />
        </a>
      } @else {
        <div
          class="rounded-lg border border-surface"
          [class.border-dashed]="!slot.match"
          [attr.aria-label]="cardLabel(slot)"
          role="group"
        >
          <ng-container *ngTemplateOutlet="entries; context: { $implicit: slot }" />
        </div>
      }
    </ng-template>

    <ng-template #entries let-slot>
      @for (entry of slot.entries; track $index; let first = $first) {
        <div
          class="flex items-center justify-between gap-2 px-3 py-1.5 text-sm"
          [class.border-t]="!first"
          [class.border-surface]="!first"
          [class.font-semibold]="entry.winner"
          aria-hidden="true"
        >
          @if (entry.name) {
            <span class="flex min-w-0 items-baseline gap-2">
              @if (seedOf(entry); as seed) {
                <span class="w-4 shrink-0 text-right text-xs text-muted-color tabular-nums">
                  {{ seed }}
                </span>
              }
              <span class="truncate">{{ entry.name }}</span>
            </span>
          } @else if (slot.bye) {
            <span class="text-muted-color">Bye</span>
          } @else {
            <span class="text-muted-color">To be decided</span>
          }
          @if (entry.score !== null) {
            <span class="tabular-nums">{{ entry.score }}</span>
          }
        </div>
      }
    </ng-template>
  `,
})
export class PlayoffBracketComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly info = input<FlightInfo>();
  /** `undefined` while loading. */
  readonly matches = input<MatchSummary[]>();
  readonly openMatchId = input<number>();
  readonly today = input(new Date());
  /** Each team's seed (backend #486), shown beside its name; empty without seeds. */
  readonly seeds = input<ReadonlyMap<number, number>>(new Map());

  protected readonly roundLabelId = `bracket-round-${nextId++}`;
  protected readonly played = slotPlayed;
  /** Quarterfinals, semifinals and final, as placeholders. */
  protected readonly skeletonColumns = [[1, 2, 3, 4], [1, 2], [1]];

  readonly rounds = computed(() => {
    const info = this.info();
    const matches = this.matches();
    return info && matches ? playoffBracket(info, matches) : undefined;
  });

  /** The round being played, or the last one played; the phone shows it first. */
  readonly currentRound = computed(() => {
    const info = this.info();
    const rounds = this.rounds() ?? [];
    const week = info ? currentWeek(info, this.today()) : 0;
    return (rounds.find((r) => r.week === week) ?? rounds[rounds.length - 1])?.round ?? 1;
  });
  readonly shownRound = linkedSignal(() => this.currentRound());
  /** On a phone: the picked round and, under it, the next. */
  readonly shownRounds = computed(() =>
    (this.rounds() ?? []).filter(
      (r) => r.round === this.shownRound() || r.round === this.shownRound() + 1,
    ),
  );

  seedOf(entry: BracketEntry): number | undefined {
    return entry.teamId === undefined ? undefined : this.seeds().get(entry.teamId);
  }

  /** What a screen reader hears for a match card: "(1) Birdie Hunters vs (8) Green Machine". */
  cardLabel(slot: BracketSlot): string {
    const [home, away] = slot.entries.map((e) => {
      const seed = this.seedOf(e);
      return e.name ? (seed ? `(${seed}) ${e.name}` : e.name) : 'to be decided';
    });
    if (slot.bye) {
      return `${home}: bye`;
    }
    if (slot.match && slotPlayed(slot)) {
      return `Scorecard: ${home} ${scoreText(slot.match.home_score, slot.match.away_score)} ${away}`;
    }
    return `${home} vs ${away}`;
  }
}
