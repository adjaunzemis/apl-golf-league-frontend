import {
  Component,
  computed,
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
import { NgClass } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { CardModule } from 'primeng/card';
import { DataViewModule } from 'primeng/dataview';
import { CardListSkeletonComponent } from 'src/app/shared/skeleton/card-list-skeleton.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

import { FlightsService } from '../flights.service';
import { FlightInfo } from '../../shared/flight.model';
import { Season } from 'src/app/shared/season.model';
import { AuthService } from 'src/app/auth/auth.service';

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
  ],
})
export class FlightsDashboardComponent implements OnInit, OnDestroy, OnChanges {
  private cdr = inject(ChangeDetectorRef);
  isLoading = true;

  readonly season = input.required<Season>();

  flights = signal<FlightInfo[]>([]);
  private flightsSub: Subscription;
  private flightsService = inject(FlightsService);
  private authService = inject(AuthService);

  user = signal(this.authService.user.value);
  canEdit = computed(() => {
    const u = this.user();
    return u?.is_admin || u?.edit_flights;
  });

  ngOnInit(): void {
    this.flightsSub = this.flightsService.getListUpdateListener().subscribe((result) => {
      this.cdr.markForCheck();
      console.log(`[FlightsDashboardComponent] Received list of ${result.length} flights`);
      this.flights.set([...result]);
      this.isLoading = false;
    });

    this.authService.user.subscribe((u) => {
      this.cdr.markForCheck();
      this.user.set(u);
    });
  }

  ngOnDestroy(): void {
    this.flightsSub.unsubscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const season = this.season();
    if (changes['season'] && season) {
      this.isLoading = true;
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
