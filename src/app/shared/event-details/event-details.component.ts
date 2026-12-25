import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Skeleton } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';

import { DivisionData } from '../division.model';
import { compactTable } from '../compact-table/compact-table';
import { SectionErrorComponent } from '../section-error/section-error.component';
import { TableSkeletonComponent } from '../skeleton/table-skeleton.component';
import { divisionTees, EventDetails } from './event-details';

/**
 * A flight's or tournament's details: course, address and phone, dates, secretary, and the
 * divisions with their tees (#392). The same content goes in the header's details popover on a
 * laptop and in the Info tab on a phone. Build `details` with `flightDetails()` or
 * `tournamentDetails()`.
 */
@Component({
  selector: 'app-event-details',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, Skeleton, TableModule, SectionErrorComponent, TableSkeletonComponent],
  host: { class: '@container block' },
  template: `
    @if (details(); as details) {
      <div class="flex items-center gap-3 px-4 pt-3 pb-2">
        @if (details.logo) {
          <div class="w-14 shrink-0">
            <img class="course-logo h-10 object-contain" [src]="'assets/' + details.logo" alt="" />
          </div>
        }
        <div>
          <h2 class="text-lg font-semibold" [id]="headingId()">{{ details.title }}</h2>
          <div class="text-sm text-muted-color">{{ details.subtitle }}</div>
        </div>
      </div>

      <dl class="grid grid-cols-1 gap-x-6 gap-y-3 px-4 py-3 text-sm @xs:grid-cols-2">
        @for (fact of details.facts; track fact.label) {
          <div>
            <dt class="text-xs text-muted-color">{{ fact.label }}</dt>
            <dd class="whitespace-pre-line">
              @if (fact.href) {
                <a class="text-primary hover:underline" [href]="fact.href">{{ fact.value }}</a>
              } @else {
                {{ fact.value }}
              }
            </dd>
          </div>
        }
      </dl>
    } @else if (error()) {
      <app-section-error [message]="errorMessage()" (retry)="retry.emit()" />
    } @else {
      <div
        class="flex flex-col gap-3 p-4"
        role="status"
        aria-busy="true"
        [attr.aria-label]="'Loading ' + noun()"
      >
        <div class="flex items-center gap-3">
          <p-skeleton width="3.5rem" height="2.5rem" />
          <p-skeleton width="12rem" height="1.25rem" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          @for (fact of [1, 2, 3, 4, 5, 6]; track fact) {
            <p-skeleton height="2.25rem" />
          }
        </div>
      </div>
    }

    <h3 class="px-4 pt-2 pb-1 text-sm font-semibold">Divisions and tees</h3>
    @if (tees(); as tees) {
      <p-table [dt]="compactTable" [value]="tees" dataKey="key" stripedRows>
        <ng-template #header>
          <tr class="text-[0.8125rem] whitespace-nowrap [&>th]:font-medium">
            <th>Division</th>
            <th>Tee</th>
            <th>Track</th>
            <th class="text-right">Par</th>
            <th class="text-right">Rating</th>
            <th class="text-right">Slope</th>
          </tr>
        </ng-template>
        <ng-template #body let-tee>
          <tr>
            <td>{{ tee.division }}</td>
            <td>{{ tee.tee }}</td>
            <td>{{ tee.track }}</td>
            <td class="text-right tabular-nums">{{ tee.par | number: '1.0-0' }}</td>
            <td class="text-right tabular-nums">{{ tee.rating | number: '1.1-1' }}</td>
            <td class="text-right tabular-nums">{{ tee.slope | number: '1.0-0' }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td colspan="6" class="text-center text-muted-color">No divisions yet.</td>
          </tr>
        </ng-template>
      </p-table>
    } @else if (divisionsError()) {
      <app-section-error message="Couldn't load divisions" (retry)="retryDivisions.emit()" />
    } @else {
      <div class="px-4 pb-3">
        <app-table-skeleton [rows]="4" [cols]="6" label="Loading divisions" />
      </div>
    }
  `,
})
export class EventDetailsComponent {
  /** `undefined` while loading. */
  readonly details = input<EventDetails>();
  /** `undefined` while loading. */
  readonly divisions = input<DivisionData[]>();
  /** What the details are of, for loading and error messages: "flight" or "tournament". */
  readonly noun = input('flight');
  protected readonly errorMessage = computed(() => `Couldn't load ${this.noun()}`);
  /** The id for the course heading, so a popover or dialog can be named by it. */
  readonly headingId = input<string>();

  readonly error = input(false);
  readonly retry = output();
  readonly divisionsError = input(false);
  readonly retryDivisions = output();

  protected readonly compactTable = compactTable;
  protected readonly tees = computed(() => {
    const divisions = this.divisions();
    return divisions ? divisionTees(divisions) : undefined;
  });
}
