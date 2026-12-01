import {
  Component,
  inject,
  OnChanges,
  OnInit,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  output,
  ChangeDetectorRef,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { DialogService, DynamicDialogRef } from 'primeng/dynamicdialog';

import { NotificationService } from '../../notifications/notification.service';
import { Golfer } from '../../shared/golfer.model';

import {
  TournamentDivision,
  TournamentTeam,
  TournamentTeamGolfer,
} from 'src/app/shared/tournament.model';
import { TeamsService } from '../teams.service';
import { TeamCreate, TeamGolferCreate } from 'src/app/shared/team.model';
import { validateTeam } from '../team-validation';
import { GolferCreateComponent } from 'src/app/golfers/golfer-create/golfer-create.component';
import { GolfersService } from 'src/app/golfers/golfers.service';

@Component({
  selector: 'app-tournament-team-create',
  templateUrl: './tournament-team-create.component.html',
  styleUrl: './tournament-team-create.component.css',
  imports: [
    FormsModule,
    CardModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    SelectModule,
    ButtonModule,
    TableModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DialogService],
})
export class TournamentTeamCreateComponent implements OnInit, OnChanges {
  private cdr = inject(ChangeDetectorRef);
  readonly refreshTeamsForTournament = output<number>();

  readonly allowSubstitutes = input(false);
  readonly allowDelete = input(false);

  readonly golferOptions = input<Golfer[]>([]);

  readonly tournamentId = input.required<number>();
  readonly divisionOptions = input.required<TournamentDivision[]>();
  private divisionNameToId: Record<string, number> = {};

  readonly initialTeam = input<TournamentTeam | null>();
  teamId: number | null = null;
  teamGolfers: TournamentTeamGolfer[] = [];

  teamName: string;

  newGolfer: Golfer | null = null;
  newGolferRole: string | undefined;
  newGolferDivision: TournamentDivision | null = null;

  roleOptions = ['Captain', 'Player'];

  private teamsService = inject(TeamsService);

  dialogRef: DynamicDialogRef | null;
  public dialogService = inject(DialogService);
  private golfersService = inject(GolfersService);

  private notificationService = inject(NotificationService);

  ngOnInit(): void {
    if (this.allowSubstitutes()) {
      this.roleOptions.push('Substitute');
    }

    this.updateDivisionIdMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['golferOptions'] || changes['tournamentId']) {
      this.clear();
    }

    if (changes['divisionOptions']) {
      this.clear();
      this.updateDivisionIdMap();
    }

    if (changes['initialTeam']) {
      this.clear();
      this.teamId = null;
      if (changes['initialTeam'].currentValue !== null) {
        this.refreshFromTeam(changes['initialTeam'].currentValue as TournamentTeam);
      }
    }
  }

  private updateDivisionIdMap(): void {
    this.divisionNameToId = {};
    for (const d of this.divisionOptions()) {
      this.divisionNameToId[d.name] = d.id;
    }
  }

  private refreshFromTeam(team: TournamentTeam): void {
    this.teamId = team.team_id;
    this.teamName = team.name;
    this.teamGolfers = [...team.golfers];
  }

  addGolferToTeam(): void {
    if (!this.newGolfer || !this.newGolferDivision || this.newGolferRole === undefined) {
      return;
    }
    const newGolferId = this.newGolfer.id;
    if (this.teamGolfers.some((g) => g.golfer_id === newGolferId)) {
      this.notificationService.showWarning(
        'Golfer Already Added',
        `'${this.newGolfer.name}' is already on this team.`,
      );
      return;
    }

    this.teamGolfers.push({
      golfer_id: this.newGolfer.id,
      name: this.newGolfer.name,
      role: this.newGolferRole,
      division: this.newGolferDivision.name,
    });

    this.clearNewGolfer();
  }

  removeGolferFromTeam(golfer: TournamentTeamGolfer): void {
    this.teamGolfers = this.teamGolfers.filter(
      (teamGolfer) => teamGolfer.golfer_id !== golfer.golfer_id,
    );
  }

  /** Messages for the rules the team currently breaks (mirrors the API); empty when valid. */
  get validationErrors(): string[] {
    return validateTeam(this.teamName, this.teamGolfers);
  }

  submitTeam(): void {
    if (this.validationErrors.length > 0) {
      return;
    }

    const golfers: TeamGolferCreate[] = [];
    for (const teamGolfer of this.teamGolfers) {
      golfers.push({
        golfer_id: teamGolfer.golfer_id,
        golfer_name: teamGolfer.name,
        role: teamGolfer.role,
        division_id: this.divisionNameToId[teamGolfer.division],
      });
    }

    const teamData: TeamCreate = {
      tournament_id: this.tournamentId(),
      name: this.teamName.trim(),
      golfers: golfers,
    };
    if (this.teamId) {
      // update existing team
      teamData['id'] = this.teamId;
      this.teamsService.updateTeam(teamData).subscribe(
        (team) => {
          this.cdr.markForCheck();
          console.log(`[TeamCreateComponent] Updated team '${team.name}' (id=${team.id})`);
          this.notificationService.showSuccess(
            'Team Updated',
            `Successfully updated team '${team.name}'`,
            5000,
          );

          this.clear();

          this.refreshTeamsForTournament.emit(this.tournamentId());
        },
        () => {
          this.cdr.markForCheck();
          console.error(
            `[TeamCreateComponent] Unable to update team '${teamData.name}' (id=${teamData.id})`,
          );
        },
      );
    } else {
      // create new team
      this.teamsService.createTeam(teamData).subscribe(
        (team) => {
          this.cdr.markForCheck();
          console.log(`[TeamCreateComponent] Created team '${team.name}' (id=${team.id})`);
          this.notificationService.showSuccess(
            'Team Created',
            `Successfully created team '${team.name}'`,
            5000,
          );

          this.clear();

          this.refreshTeamsForTournament.emit(this.tournamentId());
        },
        () => {
          this.cdr.markForCheck();
          console.error(`[TeamCreateComponent] Unable to create team '${teamData.name}'`);
        },
      );
    }
  }

  deleteTeam(): void {
    if (this.teamId) {
      this.teamsService.deleteTeam(this.teamId).subscribe(
        (team) => {
          this.cdr.markForCheck();
          console.log(`[TeamCreateComponent] Deleted team '${team.name}' (id=${team.id})`);
          this.notificationService.showSuccess(
            'Team Deleted',
            `Successfully deleted team '${team.name}'`,
            5000,
          );

          this.clear();

          this.refreshTeamsForTournament.emit(this.tournamentId());
        },
        () => {
          this.cdr.markForCheck();
          console.error(`[TeamCreateComponent] Unable to delete team id=${this.teamId}`);
        },
      );
    }
  }

  clear(): void {
    this.clearNewGolfer();
    this.clearTeam();
  }

  private clearTeam(): void {
    this.teamId = null;
    this.teamName = '';
    this.teamGolfers = [];
  }

  private clearNewGolfer(): void {
    this.newGolfer = null;
    this.newGolferRole = undefined;
    this.newGolferDivision = null;
  }

  // TODO: Consolidate with HeaderComponent?
  onRegisterGolfer(): void {
    this.dialogRef = this.dialogService.open(GolferCreateComponent, {
      width: '300px',
      modal: true,
    });
    if (this.dialogRef === null) {
      return;
    }

    this.dialogRef.onClose.subscribe((golferData) => {
      this.cdr.markForCheck();
      if (golferData !== null && golferData !== undefined) {
        this.golfersService
          .createGolfer(
            golferData.name,
            golferData.affiliation,
            golferData.email,
            golferData.phone !== '' ? golferData.phone : null,
          )
          .subscribe((result) => {
            this.cdr.markForCheck();
            console.log(`[TeamCreateComponent] Successfully registered golfer: ${result.name}`);
            this.notificationService.showSuccess(
              'Registered Golfer',
              `Successfully registered golfer: ${result.name}`,
              5000,
            );

            this.golfersService.getAllGolfers();
          });
      }
    });
  }
}
