import {
  Component,
  computed,
  inject,
  OnChanges,
  OnInit,
  signal,
  SimpleChanges,
  ChangeDetectionStrategy,
  input,
  ChangeDetectorRef,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

import { FlightsService } from '../flights.service';
import { FlightInfo } from '../../shared/flight.model';
import { Season } from 'src/app/shared/season.model';
import { AuthService } from 'src/app/auth/auth.service';
import { SectionErrorComponent } from 'src/app/shared/section-error/section-error.component';

@Component({
  selector: 'app-flights-dashboard',
  templateUrl: './flights-dashboard.component.html',
  styleUrl: './flights-dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    RouterModule,
    CardModule,
    DataViewModule,
    CardListSkeletonComponent,
    ButtonModule,
    TooltipModule,
    SectionErrorComponent,
  ],
})
export class FlightsDashboardComponent implements OnInit, OnChanges {
  private cdr = inject(ChangeDetectorRef);

  readonly season = input.required<Season>();

  private flightsService = inject(FlightsService);
  /** The season's flights. (Not `list`: the template has a `#list` ref.) */
  readonly flightList = this.flightsService.list;
  readonly flights = computed(() => this.flightList.value() ?? []);
  readonly isLoading = computed(() => !this.flightList.value() && !this.flightList.error());
  private authService = inject(AuthService);

  user = signal(this.authService.user.value);
  canEdit = computed(() => {
    const u = this.user();
    return u?.is_admin || u?.edit_flights;
  });

  ngOnInit(): void {
    this.authService.user.subscribe((u) => {
      this.cdr.markForCheck();
      this.user.set(u);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const season = this.season();
    if (changes['season'] && season) {
      this.flightsService.getList(season.year);
    }
  }

  getName(flight: FlightInfo) {
    let name = flight.name;
    if (!this.season().is_active) {
      name += ` (${flight.year})`;
    }
    return name;
  }

  getSecretariesEmailList(): string {
    // TODO: Deduplicate emails
    let emailList = '';
    for (const flight of this.flights()) {
      if (flight.secretary_email) {
        emailList += flight.secretary_email + ';';
      }
    }
    return emailList.substring(0, emailList.length - 1);
  }
}
