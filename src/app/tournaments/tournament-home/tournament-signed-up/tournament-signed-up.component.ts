import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';

import { TournamentFreeAgentGolfer, TournamentTeam } from 'src/app/shared/tournament.model';
import { compactTable } from 'src/app/shared/compact-table/compact-table';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';

type SignedUpView = 'teams' | 'free-agents';

let nextId = 0;

/**
 * Who has signed up for a tournament that hasn't been played (#398): its teams with their
 * captains, or its free agents. Replaces the leaderboard until scores are posted.
 */
@Component({
  selector: 'app-tournament-signed-up',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container block' },
  imports: [
    DecimalPipe,
    FormsModule,
    RouterLink,
    SelectButton,
    TableModule,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  template: `
    <div class="flex flex-wrap items-center gap-2 px-4 pb-2">
      <span class="sr-only" [id]="viewLabelId">Show</span>
      <p-selectbutton
        [options]="views()"
        optionLabel="label"
        optionValue="value"
        [allowEmpty]="false"
        [ariaLabelledBy]="viewLabelId"
        [ngModel]="view()"
        (ngModelChange)="view.set($event)"
      />
    </div>

    @if (view() === 'teams') {
      @if (teamRows(); as rows) {
        <p-table [dt]="compactTable" [value]="rows" dataKey="team_id" stripedRows>
          <ng-template #header>
            <tr class="sticky top-0 z-1">
              <th class="text-left text-[0.8125rem] font-medium">Team</th>
              <th class="text-left text-[0.8125rem] font-medium">Captain</th>
              <th class="text-right text-[0.8125rem] font-medium">Golfers</th>
            </tr>
          </ng-template>
          <ng-template #body let-row>
            <tr>
              <td>{{ row.name }}</td>
              <td>
                @if (row.captain; as captain) {
                  <a
                    class="text-primary hover:underline"
                    routerLink="/golfer"
                    [queryParams]="{ id: captain.golfer_id }"
                    >{{ captain.name }}</a
                  >
                }
              </td>
              <td class="text-right tabular-nums">{{ row.golfers }}</td>
            </tr>
          </ng-template>
          <ng-template #emptymessage>
            <tr>
              <td colspan="3" class="text-muted-color">No teams have signed up yet</td>
            </tr>
          </ng-template>
        </p-table>
      } @else if (teamsError()) {
        <app-section-error message="Couldn't load teams" (retry)="retryTeams.emit()" />
      } @else {
        <app-table-skeleton class="block px-4 pb-3" [rows]="6" [cols]="3" label="Loading teams" />
      }
    } @else {
      @if (freeAgents(); as golfers) {
        <p-table [dt]="compactTable" [value]="golfers" dataKey="golfer_id" stripedRows>
          <ng-template #header>
            <tr class="sticky top-0 z-1">
              <th class="text-left text-[0.8125rem] font-medium">Golfer</th>
              <th class="max-@sm:hidden text-left text-[0.8125rem] font-medium">Division</th>
              <th class="text-right text-[0.8125rem] font-medium">
                <span aria-hidden="true">Index</span>
                <span class="sr-only">Handicap index</span>
              </th>
            </tr>
          </ng-template>
          <ng-template #body let-golfer>
            <tr>
              <td>
                <a
                  class="text-primary hover:underline"
                  routerLink="/golfer"
                  [queryParams]="{ id: golfer.golfer_id }"
                  >{{ golfer.name }}</a
                >
              </td>
              <td class="max-@sm:hidden">{{ golfer.division }}</td>
              <td class="text-right tabular-nums">
                {{
                  golfer.handicap_index === undefined || golfer.handicap_index === null
                    ? '–'
                    : (golfer.handicap_index | number: '1.1-1')
                }}
              </td>
            </tr>
          </ng-template>
          <ng-template #emptymessage>
            <tr>
              <td colspan="3" class="text-muted-color">No free agents</td>
            </tr>
          </ng-template>
        </p-table>
      } @else if (freeAgentsError()) {
        <app-section-error message="Couldn't load free agents" (retry)="retryFreeAgents.emit()" />
      } @else {
        <app-table-skeleton
          class="block px-4 pb-3"
          [rows]="3"
          [cols]="3"
          label="Loading free agents"
        />
      }
    }
  `,
})
export class TournamentSignedUpComponent {
  /** `undefined` while loading. */
  readonly teams = input<TournamentTeam[]>();
  readonly teamsError = input(false);
  readonly retryTeams = output();
  /** `undefined` while loading. */
  readonly freeAgents = input<TournamentFreeAgentGolfer[]>();
  readonly freeAgentsError = input(false);
  readonly retryFreeAgents = output();

  protected readonly compactTable = compactTable;
  protected readonly viewLabelId = `signed-up-view-${nextId++}`;

  readonly view = signal<SignedUpView>('teams');
  /** "Teams (9)" and "Free agents (3)", once each list has loaded. */
  readonly views = computed<{ label: string; value: SignedUpView }[]>(() => {
    const count = (list?: unknown[]) => (list ? ` (${list.length})` : '');
    return [
      { label: `Teams${count(this.teams())}`, value: 'teams' },
      { label: `Free agents${count(this.freeAgents())}`, value: 'free-agents' },
    ];
  });

  /** By name, with the captain and how many golfers each team has. */
  readonly teamRows = computed(() => {
    const teams = this.teams();
    if (!teams) {
      return undefined;
    }
    return [...teams]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((team) => ({
        team_id: team.team_id,
        name: team.name,
        captain: team.golfers.find((g) => g.role.toLowerCase() === 'captain'),
        golfers: team.golfers.length,
      }));
  });
}
