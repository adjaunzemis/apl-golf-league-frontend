import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnChanges,
  SimpleChanges,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { Button } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { SelectButton } from 'primeng/selectbutton';

import { NotificationService } from '../notifications/notification.service';
import { Golfer } from '../shared/golfer.model';
import { FreeAgentCadence } from '../shared/free-agent.model';
import { LoggerService } from '../shared/logger.service';
import { TeamsService } from '../teams/teams.service';
import { GolferRegistrationService } from '../golfers/golfer-registration.service';
import { SignupDivision, SignupTarget } from './signups';

/**
 * Signing up one golfer without a team (#397): as a free agent (a flight or a tournament; a flight
 * also asks how often they can play) or as a flight substitute.
 */
@Component({
  selector: 'app-golfer-signup-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, SelectModule, SelectButton],
  host: { class: 'flex flex-col' },
  template: `
    <div class="flex flex-col gap-4 px-4 pb-4">
      <p class="text-sm">
        Free agents want a regular spot on a team. Substitutes fill in when a team is short.
      </p>

      <div class="flex flex-col gap-1">
        <label class="text-sm font-medium" [for]="id('golfer')">Golfer</label>
        <p-select
          [inputId]="id('golfer')"
          ariaLabel="Golfer"
          [options]="golferOptions()"
          [(ngModel)]="golfer"
          optionLabel="name"
          [filter]="true"
          filterBy="name"
          placeholder="Search golfers"
        />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-sm font-medium" [for]="id('division')">Division</label>
        <p-select
          [inputId]="id('division')"
          ariaLabel="Division"
          [options]="divisionOptions()"
          [(ngModel)]="division"
          optionLabel="name"
          placeholder="Choose a division"
        />
      </div>

      @if (asksCadence()) {
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium" [id]="id('cadence')">How often can you play?</span>
          <p-selectbutton
            [options]="cadenceOptions"
            [(ngModel)]="cadence"
            [ariaLabelledBy]="id('cadence')"
          />
        </div>
      }

      <p class="text-sm text-muted-color">
        Golfer not listed?
        <button type="button" class="text-primary hover:underline" (click)="registerGolfer()">
          Register a new golfer
        </button>
      </p>
    </div>

    <div
      class="sticky bottom-0 mt-auto flex items-center justify-end gap-2 border-t border-surface bg-surface-0 px-4 py-3 dark:bg-surface-900"
    >
      <p-button label="Clear" severity="secondary" [disabled]="saving" (onClick)="clear()" />
      <p-button
        [label]="mode() === 'substitute' ? 'Join as substitute' : 'Join as free agent'"
        [disabled]="!ready()"
        [loading]="saving"
        (onClick)="submit()"
      />
    </div>
  `,
})
export class GolferSignupFormComponent implements OnChanges {
  private log = inject(LoggerService).scoped('GolferSignupFormComponent');
  private cdr = inject(ChangeDetectorRef);
  private teamsService = inject(TeamsService);
  private notificationService = inject(NotificationService);
  private golferRegistration = inject(GolferRegistrationService);

  readonly mode = input.required<'free-agent' | 'substitute'>();
  readonly event = input.required<SignupTarget>();
  readonly golferOptions = input<Golfer[]>([]);
  readonly divisionOptions = input.required<SignupDivision[]>();
  /** After a sign-up: the page reloads the lists. */
  readonly changed = output();

  protected readonly cadenceOptions = Object.values(FreeAgentCadence);
  /** A flight's free agents say how often they can play. */
  protected readonly asksCadence = computed(
    () => this.mode() === 'free-agent' && this.event().kind === 'flight',
  );

  golfer: Golfer | null = null;
  division: SignupDivision | null = null;
  cadence: FreeAgentCadence | null = null;
  saving = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['event'] || changes['mode'] || changes['divisionOptions']) {
      this.clear();
    }
  }

  protected id(field: string): string {
    return `signup-${this.mode()}-${field}`;
  }

  ready(): boolean {
    return !!this.golfer && !!this.division && (!this.asksCadence() || !!this.cadence);
  }

  submit(): void {
    const golfer = this.golfer;
    const division = this.division;
    if (!golfer || !division || !this.ready() || this.saving) {
      return;
    }
    const event = this.event();
    let request: Observable<unknown>;
    if (this.mode() === 'substitute') {
      request = this.teamsService.addSubstitute({
        flight_id: event.id,
        golfer_id: golfer.id,
        division_id: division.id,
      });
    } else if (event.kind === 'flight') {
      request = this.teamsService.addFlightFreeAgent({
        flight_id: event.id,
        golfer_id: golfer.id,
        division_id: division.id,
        cadence: this.cadence!,
      });
    } else {
      request = this.teamsService.addTournamentFreeAgent({
        tournament_id: event.id,
        golfer_id: golfer.id,
        division_id: division.id,
      });
    }
    const role = this.mode() === 'substitute' ? 'substitute' : 'free agent';
    this.saving = true;
    request.subscribe({
      next: () => {
        this.saving = false;
        this.log.info(`Added ${role} '${golfer.name}' to ${event.kind} id=${event.id}`);
        this.notificationService.showSuccess(
          this.mode() === 'substitute' ? 'Substitute Added' : 'Free Agent Added',
          `Successfully added ${role} '${golfer.name}'`,
          5000,
        );
        this.clear();
        this.changed.emit();
        this.cdr.markForCheck();
      },
      error: () => {
        // The error interceptor has shown why; keep the selection to fix and resubmit
        this.saving = false;
        this.log.error(`Unable to add ${role} '${golfer.name}' to ${event.kind} id=${event.id}`);
        this.cdr.markForCheck();
      },
    });
  }

  clear(): void {
    this.golfer = null;
    this.division = null;
    this.cadence = null;
  }

  registerGolfer(): void {
    this.golferRegistration.open();
  }
}
