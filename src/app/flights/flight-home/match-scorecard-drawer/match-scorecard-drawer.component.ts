import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Drawer } from 'primeng/drawer';
import { Tag } from 'primeng/tag';

import { MatchesService } from 'src/app/matches/matches.service';
import { MatchScorecardComponent } from 'src/app/matches/match-scorecard/match-scorecard.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { scoreText } from '../flight-home';

/**
 * A match's scorecard in a drawer (#393), full screen on phones. The flight page opens it while
 * the URL has `?match=<id>`, so a scorecard has its own link. The scorecard itself is the shared
 * `app-match-scorecard`, unchanged.
 */
@Component({
  selector: 'app-match-scorecard-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    Drawer,
    Tag,
    MatchScorecardComponent,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  template: `
    <p-drawer
      [visible]="matchId() !== undefined"
      (visibleChange)="!$event && closed.emit()"
      position="right"
      styleClass="w-full md:w-[44rem]"
      ariaCloseLabel="Close scorecard"
      [blockScroll]="true"
    >
      <ng-template #header>
        <h2 class="text-lg font-semibold">
          {{ title() }}
        </h2>
      </ng-template>

      @if (match(); as match) {
        <div class="flex items-start gap-3 pb-3">
          <div class="min-w-0 flex-1">
            <div class="font-semibold">{{ match.home_team_name }}</div>
            <div class="text-sm text-muted-color">Home</div>
          </div>
          <div class="text-2xl font-semibold whitespace-nowrap tabular-nums">
            {{ scoreText(match.home_score, match.away_score) }}
          </div>
          <div class="min-w-0 flex-1 text-right">
            <div class="font-semibold">{{ match.away_team_name }}</div>
            <div class="text-sm text-muted-color">Away</div>
          </div>
        </div>
        @if (match.rounds.length > 0) {
          <div class="flex flex-wrap gap-2 pb-3">
            <p-tag
              severity="secondary"
              [value]="'Played ' + (match.rounds[0].date_played | date: 'MMM d')"
            />
          </div>
          <div class="overflow-x-auto">
            <app-match-scorecard [match]="match" [topTeamId]="match.home_team_id" />
          </div>
        } @else {
          <p class="text-muted-color">Decided by forfeit: there's no scorecard.</p>
        }
      } @else if (details.error()) {
        <app-section-error message="Couldn't load scorecard" (retry)="details.retry()" />
      } @else {
        <app-table-skeleton [rows]="6" [cols]="10" label="Loading scorecard" />
      }
    </p-drawer>
  `,
})
export class MatchScorecardDrawerComponent {
  private readonly matchesService = inject(MatchesService);

  /** The match to show; the drawer is closed while it's undefined. */
  readonly matchId = input<number>();
  readonly closed = output();

  protected readonly details = this.matchesService.match;
  protected readonly scoreText = scoreText;

  /** The requested match's details, once they've loaded (not a match from another page). */
  readonly match = computed(() => {
    const data = this.details.value();
    return data && data.match_id === this.matchId() ? data : undefined;
  });

  readonly title = computed(() => {
    const match = this.match();
    return match ? `Week ${match.week} scorecard` : 'Scorecard';
  });

  constructor() {
    effect(() => {
      const id = this.matchId();
      if (id !== undefined && untracked(() => this.details.value()?.match_id) !== id) {
        this.matchesService.getMatch(id);
      }
    });
  }
}
