import { Component, inject, OnInit, ChangeDetectionStrategy, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';

import { TeamData } from 'src/app/shared/team.model';
import { TeamGolferData } from 'src/app/shared/golfer.model';

@Component({
  selector: 'app-team-roster',
  templateUrl: './team-roster.component.html',
  styleUrl: './team-roster.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, CardModule, TableModule],
})
export class TeamRosterComponent implements OnInit {
  readonly showTeamEmailButton = input(true);
  readonly teamData = input.required<TeamData>();

  selectedGolfer: TeamGolferData | undefined;

  private router = inject(Router);

  ngOnInit(): void {
    this.teamData().golfers.sort((a, b) => {
      if (a.role < b.role) {
        return -1;
      } else if (b.role < a.role) {
        return 1;
      }
      return 0;
    });
  }

  onGolferSelected(): void {
    if (this.selectedGolfer && this.selectedGolfer.golfer_id) {
      this.router.navigate(['/golfer'], {
        queryParams: { id: this.selectedGolfer.golfer_id },
      });
    }
  }

  getTeamEmailList(): string | null {
    let emailList = '';
    for (const golfer of this.teamData().golfers) {
      if (golfer.golfer_email) {
        emailList += golfer.golfer_email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }
}
