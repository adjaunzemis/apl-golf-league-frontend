import { Component, inject, ChangeDetectionStrategy, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { CardModule } from 'primeng/card';
import { AccordionModule, AccordionTabOpenEvent } from 'primeng/accordion';
import { TableModule } from 'primeng/table';

import { TournamentTeam, TournamentTeamGolfer } from 'src/app/shared/tournament.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

import { emailList } from 'src/app/shared/email-list';

@Component({
  selector: 'app-tournament-teams',
  templateUrl: './tournament-teams.component.html',
  styleUrl: './tournament-teams.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    CardModule,
    AccordionModule,
    TableModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class TournamentTeamsComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  /** `undefined` while loading. */
  readonly teams = input<TournamentTeam[]>();
  readonly linkGolferHome = input(true);
  readonly teamMultiSelect = input(true);
  readonly showTournamentEmailButton = input(true);
  readonly showTeamEmailButton = input(true);

  readonly teamSelected = output<TournamentTeam | null>();

  selectedGolfer: TournamentTeamGolfer;

  private router = inject(Router);

  onGolferSelected(): void {
    if (this.selectedGolfer.golfer_id) {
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

  getTournamentEmailList(): string {
    return emailList((this.teams() ?? []).flatMap((team) => team.golfers.map((g) => g.email)));
  }

  getTeamEmailList(team: TournamentTeam): string {
    return emailList(team.golfers.map((g) => g.email));
  }
}
