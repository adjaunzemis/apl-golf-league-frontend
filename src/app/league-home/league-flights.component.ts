import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  LOCALE_ID,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';

import { FlightInfo } from '../shared/flight.model';
import { clickRowLink, compactTable } from '../shared/compact-table/compact-table';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { TableSkeletonComponent } from '../shared/skeleton/table-skeleton.component';
import { flightSchedule } from './league-home';
import { isSignupOpen } from '../shared/signup-window';

/** League home's flights table (#396): course logo, flight, course and where its season is. */
@Component({
  selector: 'app-league-flights',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Button, TableModule, SectionErrorComponent, TableSkeletonComponent],
  host: { class: 'block' },
  template: `
    @if (error()) {
      <app-section-error message="Couldn't load flights" (retry)="retry.emit()" />
    } @else {
      <p-table [dt]="compactTable" [value]="flights() ?? []" dataKey="id">
        <ng-template #header>
          <tr class="sticky top-0 z-1 text-[0.8125rem] whitespace-nowrap [&>th]:font-medium">
            <th class="text-left">Flight</th>
            <th class="hidden text-left @md:table-cell">Course</th>
            <th class="hidden text-left @md:table-cell">Schedule</th>
            @if (canEdit()) {
              <th><span class="sr-only">Edit</span></th>
            }
          </tr>
        </ng-template>
        <ng-template #body let-flight>
          <tr
            class="cursor-pointer hover:bg-emphasis pointer-coarse:h-11"
            (click)="clickRowLink($event)"
          >
            <td>
              <div class="flex items-center gap-3">
                <div class="w-10 shrink-0">
                  @if (flight.logo_url) {
                    <img
                      class="course-logo h-8 object-contain"
                      [src]="'assets/' + flight.logo_url"
                      alt=""
                    />
                  }
                </div>
                <div class="min-w-0">
                  <a
                    data-row-link
                    class="font-medium text-primary hover:underline"
                    routerLink="/flight"
                    [queryParams]="{ id: flight.id }"
                  >
                    {{ name(flight) }}
                  </a>
                  <div class="text-xs text-muted-color @md:hidden">
                    {{ flight.course }} · {{ schedule(flight) }}
                  </div>
                  @if (signupOpen(flight)) {
                    <a
                      class="text-xs text-primary hover:underline"
                      routerLink="/signups"
                      [queryParams]="{ flight: flight.id }"
                      [attr.aria-label]="'Sign up for ' + name(flight)"
                    >
                      Sign up
                    </a>
                  }
                </div>
              </div>
            </td>
            <td class="hidden @md:table-cell">{{ flight.course }}</td>
            <td class="hidden @md:table-cell">{{ schedule(flight) }}</td>
            @if (canEdit()) {
              <td class="w-0 py-0 text-right">
                <p-button
                  icon="pi pi-pencil"
                  [rounded]="true"
                  [text]="true"
                  severity="secondary"
                  [routerLink]="['/flight/edit', flight.id]"
                  [ariaLabel]="'Edit ' + flight.name"
                />
              </td>
            }
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td [attr.colspan]="canEdit() ? 4 : 3">
              @if (flights()) {
                <div class="p-4 text-center text-muted-color">No flights this season.</div>
              } @else {
                <app-table-skeleton
                  [rows]="4"
                  [cols]="3"
                  [header]="false"
                  label="Loading flights"
                />
              }
            </td>
          </tr>
        </ng-template>
      </p-table>
    }
  `,
})
export class LeagueFlightsComponent {
  private readonly locale = inject(LOCALE_ID);

  /** `undefined` while loading. */
  readonly flights = input<FlightInfo[]>();
  readonly error = input(false);
  readonly canEdit = input(false);
  /** Add the year to each name, for a past season. */
  readonly showYear = input(false);
  readonly today = input(new Date());
  readonly retry = output();

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  protected name(flight: FlightInfo): string {
    return this.showYear() ? `${flight.name} (${flight.year})` : flight.name;
  }

  protected signupOpen(flight: FlightInfo): boolean {
    return isSignupOpen(flight, this.today());
  }

  protected schedule(flight: FlightInfo): string {
    return flightSchedule(flight, this.today(), this.locale);
  }
}
