import {
  Component,
  inject,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
} from '@angular/core';

import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

import { OfficersService } from '../officers.service';
import { Committee } from '../../shared/officer.model';
import { Season } from 'src/app/shared/season.model';

@Component({
  selector: 'app-officers-dashboard',
  templateUrl: './officers-dashboard.component.html',
  styleUrl: './officers-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, CardModule, DataViewModule, ProgressSpinnerModule],
})
export class OfficersDashboardComponent implements OnChanges {
  private officersService = inject(OfficersService);

  readonly season = input.required<Season>();

  readonly officers = this.officersService.officers;
  readonly isLoading = this.officersService.loading;

  ngOnChanges(changes: SimpleChanges): void {
    const season = this.season();
    if (changes['season'] && season) {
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
