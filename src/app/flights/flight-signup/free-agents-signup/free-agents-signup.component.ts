import {
  Component,
  inject,
  Input,
  OnChanges,
  OnInit,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  output,
  ChangeDetectorRef,
} from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { AccordionModule } from 'primeng/accordion';

import { FlightDivision, FlightFreeAgentGolfer } from 'src/app/shared/flight.model';
import { Golfer } from 'src/app/shared/golfer.model';
import { TeamsService } from 'src/app/teams/teams.service';
import {
  FlightFreeAgent,
  FreeAgentCadence,
  TournamentFreeAgent,
} from 'src/app/shared/free-agent.model';
import { NotificationService } from 'src/app/notifications/notification.service';
import { TournamentDivision, TournamentFreeAgentGolfer } from 'src/app/shared/tournament.model';

@Component({
  selector: 'app-free-agents-signup',
  templateUrl: './free-agents-signup.component.html',
  styleUrl: './free-agents-signup.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LowerCasePipe,
    FormsModule,
    CardModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    ButtonModule,
    TableModule,
    AccordionModule,
  ],
})
export class FreeAgentsSignupComponent implements OnInit, OnChanges {
  private cdr = inject(ChangeDetectorRef);
  readonly refreshTeamsForFlight = output<number>();
  readonly refreshTeamsForTournament = output<number>();

  readonly allowDelete = input(false);

  @Input({ required: true }) freeAgents!: FlightFreeAgentGolfer[] | TournamentFreeAgentGolfer[];

  readonly golferOptions = input.required<Golfer[]>();

  readonly flightId = input<number>();
  readonly tournamentId = input<number>();
  readonly divisionOptions = input.required<FlightDivision[] | TournamentDivision[]>();
  private divisionNameToId: Record<string, number> = {};

  newGolfer: Golfer | null = null;
  newGolferDivision: FlightDivision | null = null;
  newGolferCadence: FreeAgentCadence | null = null;

  cadenceOptions = [
    FreeAgentCadence.WEEKLY,
    FreeAgentCadence.BIWEEKLY,
    FreeAgentCadence.MONTHLY,
    FreeAgentCadence.OCCASIONALLY,
  ];

  private teamsService = inject(TeamsService);
  private notificationService = inject(NotificationService);

  ngOnInit(): void {
    this.updateDivisionIdMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['golferOptions'] || changes['flightId']) {
      this.clearNewFreeAgent();
    }

    if (changes['divisionOptions']) {
      this.clearNewFreeAgent();
      this.updateDivisionIdMap();
    }
  }

  private updateDivisionIdMap(): void {
    this.divisionNameToId = {};
    for (const d of this.divisionOptions()) {
      this.divisionNameToId[d.name] = d.id;
    }
  }

  addGolfer(): void {
    if (!this.newGolfer || !this.newGolferDivision) {
      return;
    }

    const flightId = this.flightId();
    const tournamentId = this.tournamentId();
    if (flightId) {
      if (!this.newGolferCadence) {
        return;
      }

      const freeAgent: FlightFreeAgent = {
        flight_id: flightId,
        golfer_id: this.newGolfer.id,
        division_id: this.newGolferDivision.id,
        cadence: this.newGolferCadence,
      };

      this.teamsService.addFlightFreeAgent(freeAgent).subscribe(
        () => {
          this.cdr.markForCheck();
          const flightIdValue = flightId;
          console.log(
            `[FreeAgentsSignupComponent] Added free agent '${this.newGolfer?.name}' to flight id=${flightIdValue}`,
          );
          this.notificationService.showSuccess(
            'FreeAgent Added',
            `Successfully added free agent '${this.newGolfer?.name}'`,
            5000,
          );

          this.refreshTeamsForFlight.emit(flightIdValue);

          this.clearNewFreeAgent();
        },
        () => {
          this.cdr.markForCheck();
          console.error(
            `[FreeAgentsSignupComponent] Unable to add free agent '${this.newGolfer?.name}' to flight id=${this.flightId()}`,
          );
        },
      );
    } else if (tournamentId) {
      const freeAgent: TournamentFreeAgent = {
        tournament_id: tournamentId,
        golfer_id: this.newGolfer.id,
        division_id: this.newGolferDivision.id,
      };

      this.teamsService.addTournamentFreeAgent(freeAgent).subscribe(
        () => {
          this.cdr.markForCheck();
          const tournamentIdValue = tournamentId;
          console.log(
            `[FreeAgentsSignupComponent] Added free agent '${this.newGolfer?.name}' to tournament id=${tournamentIdValue}`,
          );
          this.notificationService.showSuccess(
            'FreeAgent Added',
            `Successfully added free agent '${this.newGolfer?.name}'`,
            5000,
          );

          this.refreshTeamsForTournament.emit(tournamentIdValue);

          this.clearNewFreeAgent();
        },
        () => {
          this.cdr.markForCheck();
          console.error(
            `[FreeAgentsSignupComponent] Unable to add free agent '${this.newGolfer?.name}' to tournament id=${this.tournamentId()}`,
          );
        },
      );
    }
  }

  removeGolfer(golfer: FlightFreeAgentGolfer): void {
    const flightId = this.flightId();
    const tournamentId = this.tournamentId();
    if (flightId) {
      const freeAgent: FlightFreeAgent = {
        flight_id: flightId,
        golfer_id: golfer.golfer_id,
        division_id: this.divisionNameToId[golfer.division],
        cadence: golfer.cadence,
      };

      this.teamsService.deleteFlightFreeAgent(freeAgent).subscribe(
        () => {
          this.cdr.markForCheck();
          const flightIdValue = flightId;
          console.log(
            `[FreeAgentsSignupComponent] Deleted free agent '${golfer.name}' from flight id=${flightIdValue}`,
          );
          this.notificationService.showSuccess(
            'FreeAgent Deleted',
            `Successfully deleted free agent '${golfer.name}'`,
            5000,
          );

          this.refreshTeamsForFlight.emit(flightIdValue);

          this.clearNewFreeAgent();
        },
        () => {
          this.cdr.markForCheck();
          console.error(
            `[FreeAgentsSignupComponent] Unable to delete free agent '${golfer.name}' from flight id=${this.flightId()}`,
          );
        },
      );
    } else if (tournamentId) {
      const freeAgent: TournamentFreeAgent = {
        tournament_id: tournamentId,
        golfer_id: golfer.golfer_id,
        division_id: this.divisionNameToId[golfer.division],
      };

      this.teamsService.deleteTournamentFreeAgent(freeAgent).subscribe(
        () => {
          this.cdr.markForCheck();
          const tournamentIdValue = tournamentId;
          console.log(
            `[FreeAgentsSignupComponent] Deleted free agent '${golfer.name}' from tournament id=${tournamentIdValue}`,
          );
          this.notificationService.showSuccess(
            'FreeAgent Deleted',
            `Successfully deleted free agent '${golfer.name}'`,
            5000,
          );

          this.refreshTeamsForTournament.emit(tournamentIdValue);

          this.clearNewFreeAgent();
        },
        () => {
          this.cdr.markForCheck();
          console.error(
            `[FreeAgentsSignupComponent] Unable to delete free agent '${golfer.name}' from tournament id=${this.tournamentId()}`,
          );
        },
      );
    }
  }

  private clearNewFreeAgent(): void {
    this.newGolfer = null;
    this.newGolferDivision = null;
    this.newGolferCadence = null;
  }
}
