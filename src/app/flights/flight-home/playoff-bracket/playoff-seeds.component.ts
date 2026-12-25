import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective, ButtonLabel } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { InputNumber } from 'primeng/inputnumber';
import { Message } from 'primeng/message';

import { NotificationService } from 'src/app/notifications/notification.service';
import { FlightSeed, FlightTeam } from 'src/app/shared/flight.model';
import { LoggerService } from 'src/app/shared/logger.service';
import { FlightsService } from '../../flights.service';

let nextId = 0;

/** The seed used twice, if any: the backend refuses two teams with the same seed. */
export function sharedSeed(seeds: readonly (number | null | undefined)[]): number | undefined {
  const seen = new Set<number>();
  for (const seed of seeds) {
    if (seed == null) continue;
    if (seen.has(seed)) return seed;
    seen.add(seed);
  }
  return undefined;
}

/**
 * Officers set a playoff flight's seeds (backend #486): one number per team, 1 the top seed, or
 * none. Saving replaces them all, so two teams can swap seeds in one go.
 */
@Component({
  selector: 'app-playoff-seeds',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ButtonDirective, ButtonLabel, Dialog, InputNumber, Message],
  template: `
    <p-dialog
      header="Seeds"
      appendTo="body"
      [visible]="visible()"
      (visibleChange)="visible.set($event)"
      [modal]="true"
      [draggable]="false"
      [style]="{ width: '28rem' }"
      [breakpoints]="{ '640px': '100vw' }"
      styleClass="max-sm:h-dvh max-sm:max-h-dvh max-sm:rounded-none"
    >
      <p class="mb-2 text-sm text-muted-color">
        1 is the top seed. Leave a team blank for no seed.
      </p>
      <ul>
        @for (team of rows(); track team.team_id) {
          <li class="flex items-center justify-between gap-3 border-t border-surface py-2">
            <label class="min-w-0 truncate" [for]="inputId(team)">{{ team.name }}</label>
            <p-inputnumber
              [inputId]="inputId(team)"
              [formControl]="form.controls[team.team_id]"
              [min]="1"
              [max]="99"
              [useGrouping]="false"
              inputStyleClass="w-16 text-right"
            />
          </li>
        }
      </ul>
      @if (shared(); as seed) {
        <p-message class="mt-2" severity="error">Two teams have seed {{ seed }}</p-message>
      }
      <ng-template #footer>
        <button pButton type="button" severity="secondary" (click)="visible.set(false)">
          <span pButtonLabel>Cancel</span>
        </button>
        <button
          pButton
          type="button"
          [loading]="saving()"
          [disabled]="!!shared() || !flightId()"
          (click)="save()"
        >
          <span pButtonLabel>Save</span>
        </button>
      </ng-template>
    </p-dialog>
  `,
})
export class PlayoffSeedsComponent {
  private readonly flightsService = inject(FlightsService);
  private readonly notificationService = inject(NotificationService);
  private readonly log = inject(LoggerService).scoped('PlayoffSeedsComponent');

  readonly visible = model(false);
  readonly flightId = input<number>();
  readonly teams = input<FlightTeam[]>();
  /** The seeds were saved; the response has the flight's teams. */
  readonly saved = output<FlightTeam[]>();

  protected readonly form = new FormRecord<FormControl<number | null>>({});
  private readonly values = signal<Record<string, number | null>>({});
  /** The teams, by seed then name, as they were when the dialog opened: rows don't jump. */
  protected readonly rows = signal<FlightTeam[]>([]);
  protected readonly shared = computed(() => sharedSeed(Object.values(this.values())));
  protected readonly saving = signal(false);
  private readonly idPrefix = `seed-${nextId++}`;

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.values.set(this.form.getRawValue()));
    effect(() => {
      if (this.visible()) {
        const teams = this.teams() ?? [];
        untracked(() => this.reset(teams));
      }
    });
  }

  protected inputId(team: FlightTeam): string {
    return `${this.idPrefix}-${team.team_id}`;
  }

  private reset(teams: FlightTeam[]): void {
    for (const key of Object.keys(this.form.controls)) {
      this.form.removeControl(key, { emitEvent: false });
    }
    const rows = [...teams].sort(
      (a, b) => (a.seed ?? Infinity) - (b.seed ?? Infinity) || a.name.localeCompare(b.name),
    );
    for (const team of rows) {
      this.form.addControl(String(team.team_id), new FormControl(team.seed ?? null), {
        emitEvent: false,
      });
    }
    this.rows.set(rows);
    this.values.set(this.form.getRawValue());
  }

  save(): void {
    const id = this.flightId();
    if (id === undefined || this.shared()) {
      return;
    }
    const seeds: FlightSeed[] = Object.entries(this.form.getRawValue())
      .filter((entry): entry is [string, number] => entry[1] != null)
      .map(([teamId, seed]) => ({ team_id: Number(teamId), seed }));
    this.saving.set(true);
    this.flightsService.setSeeds(id, seeds).subscribe({
      next: (teams) => {
        this.saving.set(false);
        this.visible.set(false);
        this.notificationService.showSuccess('Seeds saved', 'The bracket shows them now');
        this.saved.emit(teams);
      },
      error: (error) => {
        this.saving.set(false);
        this.log.error('Unable to save seeds', error);
      },
    });
  }
}
