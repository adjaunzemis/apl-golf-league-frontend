import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { Button } from 'primeng/button';
import { SelectButton } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';

import { NotificationService } from '../notifications/notification.service';
import { LoggerService } from '../shared/logger.service';
import { compactTable } from '../shared/compact-table/compact-table';
import { SectionErrorComponent } from '../shared/section-error/section-error.component';
import { TableSkeletonComponent } from '../shared/skeleton/table-skeleton.component';
import { FlightFreeAgentGolfer } from '../shared/flight.model';
import { TeamsService } from '../teams/teams.service';
import { CAPTAIN_ROLE } from '../teams/team-validation';
import { SignupDivision, SignupGolfer, SignupTarget, SignupTeam } from './signups';

type RosterList = 'teams' | 'free-agents' | 'substitutes';

/**
 * Who has signed up for an event (#397): its teams, free agents and (flights) substitutes. Picking
 * a team loads it into the team form to update. Admins can remove free agents and substitutes.
 */
let nextId = 0;

@Component({
  selector: 'app-signup-roster',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LowerCasePipe,
    FormsModule,
    Button,
    SelectButton,
    TableModule,
    SectionErrorComponent,
    TableSkeletonComponent,
  ],
  host: { class: 'flex flex-col' },
  template: `
    <span class="sr-only" [id]="listLabelId">Signed up list</span>
    <p-selectbutton
      class="mx-4 mb-2 self-start"
      [options]="listOptions()"
      optionLabel="label"
      optionValue="value"
      [allowEmpty]="false"
      [ariaLabelledBy]="listLabelId"
      [ngModel]="list()"
      (ngModelChange)="list.set($event)"
    />

    @switch (list()) {
      @case ('teams') {
        @if (teamsError()) {
          <app-section-error message="Couldn't load teams" (retry)="retryTeams.emit()" />
        } @else {
          <p-table [dt]="compactTable" [value]="teams() ?? []" dataKey="team_id">
            <ng-template #header>
              <tr class="sticky top-0 z-1 text-[0.8125rem] whitespace-nowrap [&>th]:font-medium">
                <th class="text-left">Team</th>
                <th class="text-left">Captain</th>
                <th class="text-right">Golfers</th>
              </tr>
            </ng-template>
            <ng-template #body let-team>
              <tr
                class="cursor-pointer hover:bg-emphasis pointer-coarse:h-11"
                [class.bg-highlight]="team.team_id === selectedTeamId()"
                (click)="teamSelected.emit(team)"
              >
                <td>
                  <button
                    type="button"
                    class="text-left font-medium hover:underline"
                    [attr.aria-pressed]="team.team_id === selectedTeamId()"
                    [attr.aria-label]="'Update ' + team.name"
                    (click)="$event.stopPropagation(); teamSelected.emit(team)"
                  >
                    {{ team.name }}
                  </button>
                </td>
                <td>{{ captain(team) }}</td>
                <td class="text-right tabular-nums">{{ team.golfers.length }}</td>
              </tr>
            </ng-template>
            <ng-template #emptymessage>
              <tr>
                <td colspan="3">
                  @if (teams()) {
                    <div class="p-4 text-center text-muted-color">No teams yet.</div>
                  } @else {
                    <app-table-skeleton
                      [rows]="6"
                      [cols]="3"
                      [header]="false"
                      label="Loading teams"
                    />
                  }
                </td>
              </tr>
            </ng-template>
          </p-table>
          @if (teams()?.length) {
            <p class="mt-auto border-t border-surface px-4 py-3 text-sm text-muted-color">
              Select your team to update it
            </p>
          }
        }
      }
      @default {
        @if (golfersError()) {
          <app-section-error [message]="golfersErrorMessage()" (retry)="retryGolfers()" />
        } @else {
          <p-table [dt]="compactTable" [value]="golfers() ?? []" dataKey="golfer_id">
            <ng-template #header>
              <tr class="sticky top-0 z-1 text-[0.8125rem] whitespace-nowrap [&>th]:font-medium">
                <th class="text-left">Golfer</th>
                <th class="text-left">Division</th>
                @if (showsCadence()) {
                  <th class="text-left">Plays</th>
                }
                <th class="w-0"><span class="sr-only">Actions</span></th>
              </tr>
            </ng-template>
            <ng-template #body let-golfer>
              <tr>
                <td class="font-medium">{{ golfer.name }}</td>
                <td>{{ golfer.division }}</td>
                @if (showsCadence()) {
                  <td>{{ golfer.cadence }}</td>
                }
                <td class="py-0 whitespace-nowrap">
                  @if (golfer.email) {
                    <a
                      class="inline-flex size-8 items-center justify-center rounded-md text-primary hover:bg-emphasis"
                      [href]="'mailto:' + (golfer.email | lowercase)"
                      [attr.aria-label]="'Email ' + golfer.name"
                    >
                      <i class="pi pi-envelope" aria-hidden="true"></i>
                    </a>
                  }
                  @if (canRemove()) {
                    <p-button
                      icon="pi pi-times"
                      [text]="true"
                      [rounded]="true"
                      size="small"
                      [ariaLabel]="'Remove ' + golfer.name"
                      [disabled]="removing() === golfer.golfer_id"
                      (onClick)="remove(golfer)"
                    />
                  }
                </td>
              </tr>
            </ng-template>
            <ng-template #emptymessage>
              <tr>
                <td colspan="4">
                  @if (golfers()) {
                    <div class="p-4 text-center text-muted-color">
                      No {{ list() === 'substitutes' ? 'substitutes' : 'free agents' }} yet.
                    </div>
                  } @else {
                    <app-table-skeleton
                      [rows]="4"
                      [cols]="3"
                      [header]="false"
                      [label]="
                        'Loading ' + (list() === 'substitutes' ? 'substitutes' : 'free agents')
                      "
                    />
                  }
                </td>
              </tr>
            </ng-template>
          </p-table>
        }
      }
    }
  `,
})
export class SignupRosterComponent {
  /** Names the list picker, which has no ariaLabel input. */
  protected readonly listLabelId = `signup-roster-list-${nextId++}`;

  private log = inject(LoggerService).scoped('SignupRosterComponent');
  private teamsService = inject(TeamsService);
  private notificationService = inject(NotificationService);

  readonly event = input.required<SignupTarget>();
  /** Each list is `undefined` while loading. */
  readonly teams = input<SignupTeam[]>();
  readonly freeAgents = input<SignupGolfer[]>();
  /** Flights only. */
  readonly substitutes = input<SignupGolfer[]>();
  readonly teamsError = input(false);
  readonly freeAgentsError = input(false);
  readonly substitutesError = input(false);
  readonly divisions = input<SignupDivision[]>([]);
  readonly selectedTeamId = input<number>();
  /** Admins can remove free agents and substitutes. */
  readonly canRemove = input(false);

  readonly teamSelected = output<SignupTeam>();
  readonly retryTeams = output();
  readonly retryFreeAgents = output();
  readonly retrySubstitutes = output();
  /** After a removal: the page reloads the lists. */
  readonly changed = output();

  protected readonly compactTable = compactTable;
  /** Back to Teams when the event changes. */
  protected readonly list = linkedSignal<SignupTarget, RosterList>({
    source: this.event,
    computation: () => 'teams',
  });
  protected readonly removing = signal<number | undefined>(undefined);

  protected readonly listOptions = computed(() => {
    const count = (list?: unknown[]) => (list ? ` (${list.length})` : '');
    const options: { label: string; value: RosterList }[] = [
      { label: `Teams${count(this.teams())}`, value: 'teams' },
      { label: `Free agents${count(this.freeAgents())}`, value: 'free-agents' },
    ];
    if (this.event().kind === 'flight') {
      options.push({ label: `Subs${count(this.substitutes())}`, value: 'substitutes' });
    }
    return options;
  });

  protected readonly golfers = computed(() =>
    this.list() === 'substitutes' ? this.substitutes() : this.freeAgents(),
  );
  protected readonly golfersError = computed(() =>
    this.list() === 'substitutes' ? this.substitutesError() : this.freeAgentsError(),
  );
  protected readonly golfersErrorMessage = computed(
    () => `Couldn't load ${this.list() === 'substitutes' ? 'substitutes' : 'free agents'}`,
  );
  protected readonly showsCadence = computed(
    () => this.list() === 'free-agents' && this.event().kind === 'flight',
  );

  protected captain(team: SignupTeam): string {
    const captain = team.golfers.find((g) => g.role?.toUpperCase() === CAPTAIN_ROLE.toUpperCase());
    return captain?.name ?? '–';
  }

  retryGolfers(): void {
    if (this.list() === 'substitutes') {
      this.retrySubstitutes.emit();
    } else {
      this.retryFreeAgents.emit();
    }
  }

  protected remove(golfer: SignupGolfer): void {
    const event = this.event();
    const divisionId = this.divisions().find((d) => d.name === golfer.division)?.id;
    if (divisionId === undefined || this.removing() !== undefined) {
      return;
    }
    const substitute = this.list() === 'substitutes';
    let request: Observable<unknown>;
    if (substitute) {
      request = this.teamsService.deleteSubstitute({
        flight_id: event.id,
        golfer_id: golfer.golfer_id,
        division_id: divisionId,
      });
    } else if (event.kind === 'flight') {
      request = this.teamsService.deleteFlightFreeAgent({
        flight_id: event.id,
        golfer_id: golfer.golfer_id,
        division_id: divisionId,
        cadence: (golfer as FlightFreeAgentGolfer).cadence,
      });
    } else {
      request = this.teamsService.deleteTournamentFreeAgent({
        tournament_id: event.id,
        golfer_id: golfer.golfer_id,
        division_id: divisionId,
      });
    }
    const role = substitute ? 'substitute' : 'free agent';
    this.removing.set(golfer.golfer_id);
    request.subscribe({
      next: () => {
        this.removing.set(undefined);
        this.log.info(`Removed ${role} '${golfer.name}' from ${event.kind} id=${event.id}`);
        this.notificationService.showSuccess(
          substitute ? 'Substitute Deleted' : 'Free Agent Deleted',
          `Successfully removed ${role} '${golfer.name}'`,
          5000,
        );
        this.changed.emit();
      },
      error: () => {
        this.removing.set(undefined);
        this.log.error(`Unable to remove ${role} '${golfer.name}'`);
      },
    });
  }
}
