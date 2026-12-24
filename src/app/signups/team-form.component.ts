import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnChanges,
  SimpleChanges,
  inject,
  input,
  output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Button } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';

import { NotificationService } from '../notifications/notification.service';
import { Golfer } from '../shared/golfer.model';
import { TeamCreate, TeamGolferCreate } from '../shared/team.model';
import { LoggerService } from '../shared/logger.service';
import { compactTable } from '../shared/compact-table/compact-table';
import { TeamsService } from '../teams/teams.service';
import { TEAM_NAME_MAX_LENGTH, validateTeam } from '../teams/team-validation';
import { GolferRegistrationService } from '../golfers/golfer-registration.service';
import { SignupDivision, SignupGolfer, SignupTarget, SignupTeam } from './signups';

/**
 * The team sign-up form for a flight or a tournament (#397): a name and the golfers with their
 * roles and divisions. Given `initialTeam`, it updates that team instead; admins can delete it.
 * The rules mirror the API (`team-validation.ts`); what breaks them shows beside Submit.
 */
@Component({
  selector: 'app-team-form',
  templateUrl: './team-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, InputTextModule, SelectModule, TableModule],
  host: { class: 'flex flex-col' },
})
export class TeamFormComponent implements OnChanges {
  private log = inject(LoggerService).scoped('TeamFormComponent');
  private cdr = inject(ChangeDetectorRef);
  private teamsService = inject(TeamsService);
  private notificationService = inject(NotificationService);
  private golferRegistration = inject(GolferRegistrationService);

  readonly event = input.required<SignupTarget>();
  readonly golferOptions = input<Golfer[]>([]);
  readonly divisionOptions = input.required<SignupDivision[]>();
  /** A team picked from the list, to update; `null` for a new team. */
  readonly initialTeam = input<SignupTeam | null>(null);
  /** Admins can add substitutes to a flight team. */
  readonly allowSubstitutes = input(false);
  readonly allowDelete = input(false);
  /** After a create, update or delete: the page reloads the lists. */
  readonly changed = output();
  /** Clear also lets go of a team picked from the list. */
  readonly cleared = output();

  protected readonly compactTable = compactTable;
  protected readonly nameMaxLength = TEAM_NAME_MAX_LENGTH;

  teamId: number | null = null;
  teamName = '';
  teamGolfers: SignupGolfer[] = [];

  newGolfer: Golfer | null = null;
  newGolferRole: string | undefined;
  newGolferDivision: SignupDivision | null = null;

  saving = false;

  get roleOptions(): string[] {
    return this.allowSubstitutes() ? ['Captain', 'Player', 'Substitute'] : ['Captain', 'Player'];
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['event'] || changes['divisionOptions']) {
      this.clear();
    }
    if (changes['initialTeam']) {
      this.clear();
      const team = this.initialTeam();
      if (team) {
        this.teamId = team.team_id;
        this.teamName = team.name;
        this.teamGolfers = [...team.golfers];
      }
    }
  }

  addGolferToTeam(): void {
    if (!this.newGolfer || !this.newGolferDivision || this.newGolferRole === undefined) {
      return;
    }
    const newGolfer = this.newGolfer;
    if (this.teamGolfers.some((g) => g.golfer_id === newGolfer.id)) {
      this.notificationService.showWarning(
        'Golfer Already Added',
        `'${newGolfer.name}' is already on this team.`,
      );
      return;
    }
    this.teamGolfers = [
      ...this.teamGolfers,
      {
        golfer_id: newGolfer.id,
        name: newGolfer.name,
        role: this.newGolferRole,
        division: this.newGolferDivision.name,
      },
    ];
    this.clearNewGolfer();
  }

  removeGolferFromTeam(golfer: SignupGolfer): void {
    this.teamGolfers = this.teamGolfers.filter((g) => g.golfer_id !== golfer.golfer_id);
  }

  /** Messages for the rules the team currently breaks (mirrors the API); empty when valid. */
  get validationErrors(): string[] {
    return validateTeam(this.teamName, this.teamGolfers);
  }

  /** Errors show once the user has started, not on an empty form. */
  get showErrors(): boolean {
    return this.validationErrors.length > 0 && (!!this.teamName || this.teamGolfers.length > 0);
  }

  submitTeam(): void {
    if (this.validationErrors.length > 0 || this.saving) {
      return;
    }
    const divisionIds = new Map(this.divisionOptions().map((d) => [d.name, d.id]));
    const golfers: TeamGolferCreate[] = this.teamGolfers.map((g) => ({
      golfer_id: g.golfer_id,
      golfer_name: g.name,
      role: g.role,
      division_id: divisionIds.get(g.division)!,
    }));
    const event = this.event();
    const teamData: TeamCreate = {
      ...(event.kind === 'flight' ? { flight_id: event.id } : { tournament_id: event.id }),
      name: this.teamName.trim(),
      golfers,
    };
    if (this.teamId) {
      teamData.id = this.teamId;
    }
    const request = this.teamId
      ? this.teamsService.updateTeam(teamData)
      : this.teamsService.createTeam(teamData);
    const verb = this.teamId ? 'Updated' : 'Created';
    this.saving = true;
    request.subscribe({
      next: (team) => {
        this.saving = false;
        this.log.info(`${verb} team '${team.name}' (id=${team.id})`);
        this.notificationService.showSuccess(
          `Team ${verb}`,
          `Successfully ${verb.toLowerCase()} team '${team.name}'`,
          5000,
        );
        this.clear();
        this.changed.emit();
        this.cdr.markForCheck();
      },
      error: () => {
        // The error interceptor has shown why; keep the team on screen to fix and resubmit
        this.saving = false;
        this.log.error(`Unable to ${verb === 'Updated' ? 'update' : 'create'} team`);
        this.cdr.markForCheck();
      },
    });
  }

  deleteTeam(): void {
    const teamId = this.teamId;
    if (!teamId || this.saving) {
      return;
    }
    this.saving = true;
    this.teamsService.deleteTeam(teamId).subscribe({
      next: (team) => {
        this.saving = false;
        this.log.info(`Deleted team '${team.name}' (id=${team.id})`);
        this.notificationService.showSuccess(
          'Team Deleted',
          `Successfully deleted team '${team.name}'`,
          5000,
        );
        this.clear();
        this.changed.emit();
        this.cdr.markForCheck();
      },
      error: () => {
        this.saving = false;
        this.log.error(`Unable to delete team id=${teamId}`);
        this.cdr.markForCheck();
      },
    });
  }

  /** The Clear button: empties the form and lets go of a picked team. */
  onClear(): void {
    this.clear();
    this.cleared.emit();
  }

  clear(): void {
    this.clearNewGolfer();
    this.teamId = null;
    this.teamName = '';
    this.teamGolfers = [];
  }

  private clearNewGolfer(): void {
    this.newGolfer = null;
    this.newGolferRole = undefined;
    this.newGolferDivision = null;
  }

  onRegisterGolfer(): void {
    this.golferRegistration.open();
  }
}
