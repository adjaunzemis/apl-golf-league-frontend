import {
  Component,
  inject,
  OnChanges,
  OnDestroy,
  OnInit,
  signal,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  ChangeDetectorRef,
} from '@angular/core';

import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { OfficersService } from '../officers.service';
import { Committee, Officer } from '../../shared/officer.model';
import { Season } from 'src/app/shared/season.model';

@Component({
  selector: 'app-officers-dashboard',
  templateUrl: './officers-dashboard.component.html',
  styleUrls: ['./officers-dashboard.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, CardModule, DataViewModule, ProgressSpinnerModule],
})
export class OfficersDashboardComponent implements OnInit, OnDestroy, OnChanges {
  private cdr = inject(ChangeDetectorRef);
  isLoading = true;

  readonly season = input.required<Season>();

  officers = signal<Officer[]>([]);
  private officersSub: Subscription;
  private officersService = inject(OfficersService);

  ngOnInit(): void {
    this.officersSub = this.officersService.getOfficersListUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      console.log(`[OfficersDashboardComponent] Received list of ${result.length} officers`);
      this.officers.set([...result]);
      this.isLoading = false;
    });
  }

  ngOnDestroy(): void {
    this.officersSub.unsubscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const season = this.season();
    if (changes['season'] && season) {
      this.isLoading = true;
      this.officersService.getOfficersList(season.year);
    }
  }

  getTitle(): string {
    let title = 'Officers';
    const season = this.season();
    if (season && !season.is_active) {
      title += ` (${season.year})`;
    }
    return title;
  }

  getLeagueOfficersEmailList(): string {
    let emailList = '';
    for (const officer of this.officers()) {
      if (officer.committee === Committee.LEAGUE) {
        emailList += officer.email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }
}
