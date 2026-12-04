import { Component, inject, ChangeDetectionStrategy, computed, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { TeamData } from 'src/app/shared/team.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';
import { TableSkeletonComponent } from 'src/app/shared/skeleton/table-skeleton.component';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-team-roster',
  templateUrl: './team-roster.component.html',
  styleUrl: './team-roster.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DecimalPipe,
    RouterModule,
    CardModule,
    TableModule,
    TableSkeletonComponent,
    SectionErrorComponent,
  ],
})
export class TeamRosterComponent {
  /** The request failed: show a message with Retry instead of the skeleton. */
  readonly error = input(false);
  readonly retry = output();

  readonly showTeamEmailButton = input(true);
  /** `undefined` while loading. */
  readonly teamData = input<TeamData>();

  /** The team's golfers, sorted by role; `undefined` while loading. */
  readonly golfers = computed(() => {
    const golfers = this.teamData()?.golfers;
    return golfers && [...golfers].sort((a, b) => a.role.localeCompare(b.role));
  });

  selectedGolfer: TeamGolferData | undefined;

  private router = inject(Router);

  onGolferSelected(): void {
    if (this.selectedGolfer && this.selectedGolfer.golfer_id) {
      this.router.navigate(['/golfer'], {
        queryParams: { id: this.selectedGolfer.golfer_id },
      });
    }
  }

  getTeamEmailList(): string | null {
    let emailList = '';
    for (const golfer of this.golfers() ?? []) {
      if (golfer.golfer_email) {
        emailList += golfer.golfer_email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }
}
