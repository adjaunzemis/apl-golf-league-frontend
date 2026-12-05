import { Component, inject, ChangeDetectionStrategy, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { CardModule } from 'primeng/card';
import { AccordionModule, AccordionTabOpenEvent } from 'primeng/accordion';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';

import { FlightTeam, FlightGolfer } from 'src/app/shared/flight.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-flight-teams',
  templateUrl: './flight-teams.component.html',
  styleUrl: './flight-teams.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    CardModule,
    AccordionModule,
    TableModule,
    ButtonModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class FlightTeamsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly teams = input<FlightTeam[]>();
  readonly substitutes = input<FlightGolfer[]>([]);
  readonly linkTeamHome = input(true);
  readonly linkGolferHome = input(true);
  readonly teamMultiSelect = input(true);
  readonly showFlightEmailButton = input(true);
  readonly showTeamEmailButton = input(true);

  readonly teamSelected = output<FlightTeam | null>();

  selectedGolfer: FlightGolfer;

  private router = inject(Router);

  onGolferSelected(): void {
    if (this.linkGolferHome() && this.selectedGolfer.golfer_id) {
      this.router.navigate(['/golfer'], {
        queryParams: { id: this.selectedGolfer.golfer_id },
      });
    }
  }

  onTeamSelected(event: AccordionTabOpenEvent): void {
    this.teamSelected.emit(this.teams()?.[event.index] ?? null);
  }

  onTeamDeselected(): void {
    this.teamSelected.emit(null);
  }

  onTeamHomeSelected(team: FlightTeam): void {
    this.router.navigate(['/flight-team'], {
      queryParams: { id: team.team_id },
    });
  }

  getFlightEmailList(): string {
    // TODO: Deduplicate emails
    let emailList = '';
    for (const team of this.teams() ?? []) {
      for (const golfer of team.golfers) {
        if (golfer.email) {
          emailList += golfer.email + ';';
        }
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }

  getTeamEmailList(team: FlightTeam): string {
    let emailList = '';
    for (const golfer of team.golfers) {
      if (golfer.email) {
        emailList += golfer.email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }

  getSubstitutesEmailList(): string {
    let emailList = '';
    for (const golfer of this.substitutes()) {
      if (golfer.email) {
        emailList += golfer.email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }
}
