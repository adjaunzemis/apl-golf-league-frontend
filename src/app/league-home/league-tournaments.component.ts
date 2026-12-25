import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';

import { TournamentInfo } from '../shared/tournament.model';
import { clickRowLink, compactTable } from '../shared/compact-table/compact-table';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { TableSkeletonComponent } from '../shared/skeleton/table-skeleton.component';
import { byDate, TOURNAMENT_STATUS, tournamentStatus } from './league-home';

/**
 * League home's tournaments table (#396), by date: course logo, tournament, date and status, with
 * a Sign up link while sign-ups are open.
 */
@Component({
  selector: 'app-league-tournaments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    Button,
    TableModule,
    Tag,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  host: { class: 'block' },
  template: `
    @if (error()) {
      <app-section-error message="Couldn't load tournaments" (retry)="retry.emit()" />
    } @else {
      <p-table [dt]="compactTable" [value]="rows() ?? []" dataKey="id">
        <ng-template #header>
          <tr class="sticky top-0 z-1 text-[0.8125rem] whitespace-nowrap [&>th]:font-medium">
            <th class="text-left">Tournament</th>
            <th class="hidden text-left @md:table-cell">Date</th>
            <th class="text-left">Status</th>
            @if (canEdit()) {
              <th><span class="sr-only">Edit</span></th>
            }
          </tr>
        </ng-template>
        <ng-template #body let-row>
          <tr
            class="cursor-pointer hover:bg-emphasis pointer-coarse:h-11"
            (click)="clickRowLink($event)"
          >
            <td>
              <div class="flex items-center gap-3">
                <div class="w-10 shrink-0">
                  @if (row.tournament.logo_url) {
                    <img
                      class="course-logo h-8 object-contain"
                      [src]="'assets/' + row.tournament.logo_url"
                      alt=""
                    />
                  }
                </div>
                <div class="min-w-0">
                  <a
                    data-row-link
                    class="font-medium text-primary hover:underline"
                    routerLink="/tournament"
                    [queryParams]="{ id: row.tournament.id }"
                  >
                    {{ name(row.tournament) }}
                  </a>
                  <div class="text-xs text-muted-color @md:hidden">
                    {{ row.tournament.date ? (row.tournament.date | date: 'MMM d' : 'ET') : 'TBD' }}
                  </div>
                </div>
              </div>
            </td>
            <td class="hidden @md:table-cell">
              {{ row.tournament.date ? (row.tournament.date | date: 'MMM d' : 'ET') : 'TBD' }}
            </td>
            <td>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p-tag [value]="row.status.label" [severity]="row.status.severity" />
                @if (row.signupOpen) {
                  <a
                    class="text-primary hover:underline"
                    routerLink="/signups"
                    [queryParams]="{ tournament: row.tournament.id }"
                    [attr.aria-label]="'Sign up for ' + row.tournament.name"
                  >
                    Sign up
                  </a>
                }
              </div>
            </td>
            @if (canEdit()) {
              <td class="w-0 py-0 text-right">
                <p-button
                  icon="pi pi-pencil"
                  [rounded]="true"
                  [text]="true"
                  severity="secondary"
                  [routerLink]="['/tournament/edit', row.tournament.id]"
                  [ariaLabel]="'Edit ' + row.tournament.name"
                />
              </td>
            }
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td [attr.colspan]="canEdit() ? 4 : 3">
              @if (rows()) {
                <div class="p-4 text-center text-muted-color">No tournaments this season.</div>
              } @else {
                <app-table-skeleton
                  [rows]="4"
                  [cols]="3"
                  [header]="false"
                  label="Loading tournaments"
                />
              }
            </td>
          </tr>
        </ng-template>
      </p-table>
    }
  `,
})
export class LeagueTournamentsComponent {
  /** `undefined` while loading. */
  readonly tournaments = input<TournamentInfo[]>();
  readonly error = input(false);
  readonly canEdit = input(false);
  /** Add the year to each name, for a past season. */
  readonly showYear = input(false);
  readonly today = input(new Date());
  readonly retry = output();

  protected readonly compactTable = compactTable;
  protected readonly clickRowLink = clickRowLink;

  protected readonly rows = computed(() => {
    const tournaments = this.tournaments();
    const today = this.today();
    return tournaments
      ? byDate(tournaments).map((tournament) => {
          const status = tournamentStatus(tournament, today);
          return {
            tournament,
            status: TOURNAMENT_STATUS[status],
            signupOpen: status === 'signups-open',
          };
        })
      : undefined;
  });

  protected name(tournament: TournamentInfo): string {
    return this.showYear() ? `${tournament.name} (${tournament.year})` : tournament.name;
  }
}
