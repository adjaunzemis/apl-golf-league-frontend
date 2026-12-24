import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MeterGroup } from 'primeng/metergroup';
import { Skeleton } from 'primeng/skeleton';

import { GolferStatistics } from 'src/app/shared/golfer.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { scoreMix } from '../golfer-page';

/** The Scoring panel of the golfer page (#395): the season's score mix and par 3, 4, 5 averages. */
@Component({
  selector: 'app-golfer-statistics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, MeterGroup, Skeleton, SectionErrorComponent],
  host: { class: 'block px-4 pb-4' },
  template: `
    @if (error()) {
      <app-section-error message="Couldn't load statistics" (retry)="retry.emit()" />
    } @else if (statistics(); as statistics) {
      @if (statistics.num_holes > 0) {
        <p-metergroup [value]="meters()" [max]="statistics.num_holes" [ariaLabel]="mixLabel()">
          <ng-template #label>
            <ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              @for (part of mix(); track part.label) {
                <li class="flex items-center gap-1.5">
                  <span class="size-2.5 rounded-xs" [style.background]="part.color"></span>
                  {{ part.label }} <span class="font-semibold">{{ part.count }}</span>
                </li>
              }
            </ul>
          </ng-template>
        </p-metergroup>
        <dl class="mt-3 grid grid-cols-3 gap-2">
          @for (par of pars(); track par.label) {
            <div class="rounded-md px-3 py-2 bg-emphasis">
              <dt class="text-xs text-muted-color">{{ par.label }}</dt>
              <dd class="text-lg font-semibold tabular-nums">
                {{ par.average ? (par.average | number: '1.2-2') : '–' }}
              </dd>
            </div>
          }
        </dl>
      } @else {
        <p class="text-sm text-muted-color">No rounds this season.</p>
      }
    } @else {
      <div class="flex flex-col gap-3" role="status" aria-busy="true" aria-label="Loading scoring">
        <p-skeleton height="1rem" />
        <p-skeleton width="70%" height="1rem" />
        <div class="grid grid-cols-3 gap-2">
          @for (i of [1, 2, 3]; track i) {
            <p-skeleton height="3.5rem" />
          }
        </div>
      </div>
    }
  `,
})
export class GolferStatisticsComponent {
  /** `undefined` while loading. */
  readonly statistics = input<GolferStatistics>();
  readonly error = input(false);
  readonly retry = output();

  protected readonly mix = computed(() => {
    const statistics = this.statistics();
    return statistics ? scoreMix(statistics.gross_scoring) : [];
  });

  protected readonly meters = computed(() =>
    this.mix().map((part) => ({ label: part.label, value: part.count, color: part.color })),
  );

  protected readonly mixLabel = computed(
    () =>
      'Score mix: ' +
      this.mix()
        .map((part) => `${part.count} ${part.label}`)
        .join(', '),
  );

  protected readonly pars = computed(() => {
    const scoring = this.statistics()?.gross_scoring;
    return [
      { label: 'Par 3s', average: scoring?.avg_par_3_score },
      { label: 'Par 4s', average: scoring?.avg_par_4_score },
      { label: 'Par 5s', average: scoring?.avg_par_5_score },
    ];
  });
}
