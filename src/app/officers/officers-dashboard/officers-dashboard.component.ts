import {
  Component,
  computed,
  inject,
  OnChanges,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
} from '@angular/core';

import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { SkeletonModule } from 'primeng/skeleton';

import { OfficersService } from '../officers.service';
import { Committee } from '../../shared/officer.model';
import { Season } from 'src/app/shared/season.model';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-officers-dashboard',
  templateUrl: './officers-dashboard.component.html',
  styleUrl: './officers-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, CardModule, DataViewModule, SkeletonModule, SectionErrorComponent],
})
export class OfficersDashboardComponent implements OnChanges {
  private officersService = inject(OfficersService);

  /** The season to show; `undefined` while the season list loads. */
  readonly season = input.required<Season | undefined>();

  /** The season's officers. (Not `list`: the template has a `#list` ref.) */
  readonly officerList = this.officersService.officers;
  readonly officers = computed(() => this.officerList.value() ?? []);
  readonly isLoading = computed(() => !this.officerList.value() && !this.officerList.error());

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
