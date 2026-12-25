import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';

import { authGuard } from './auth/auth.guard';
import { maintenanceGuard } from './maintenance/maintenance.guard';

export const routes: Routes = [
  {
    path: 'auth/login',
    loadComponent: () => import('./auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'maintenance',
    loadComponent: () =>
      import('./maintenance/maintenance.component').then((m) => m.MaintenanceComponent),
  },
  {
    path: '',
    canActivateChild: [maintenanceGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./league-home/league-home.component').then((m) => m.LeagueHomeComponent),
      },
      {
        path: 'flight',
        loadComponent: () =>
          import('./flights/flight-home/flight-home.component').then((m) => m.FlightHomeComponent),
      },
      {
        path: 'flight/create',
        loadComponent: () =>
          import('./flights/flight-create/flight-create.component').then(
            (m) => m.FlightCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'flight/edit/:id',
        loadComponent: () =>
          import('./flights/flight-create/flight-create.component').then(
            (m) => m.FlightCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'signups',
        loadComponent: () => import('./signups/signups.component').then((m) => m.SignupsComponent),
      },
      // The sign-up pages before #397, kept for old links and bookmarks
      {
        path: 'flight-signup',
        redirectTo: () =>
          inject(Router).createUrlTree(['/signups'], { queryParams: { type: 'flights' } }),
      },
      {
        path: 'flight-team',
        loadComponent: () =>
          import('./flights/team-home/team-home.component').then((m) => m.TeamHomeComponent),
      },
      {
        path: 'flight-scorecard',
        loadComponent: () =>
          import('./flights/flight-match-create/flight-match-scorecard.component').then(
            (m) => m.FlightMatchScorecardComponent,
          ),
      },
      {
        path: 'scorecard',
        loadComponent: () =>
          import('./scorecards/any-golfer-scorecard/any-golfer-scorecard.component').then(
            (m) => m.AnyGolferScorecardComponent,
          ),
      },
      {
        path: 'flight-scorecard/edit',
        loadComponent: () =>
          import('./flights/flight-match-create/flight-match-create.component').then(
            (m) => m.FlightMatchCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'payment-records',
        loadComponent: () =>
          import('./payments/payment-records/payment-records.component').then(
            (m) => m.PaymentRecordsComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'dues-payments',
        redirectTo: () =>
          inject(Router).createUrlTree(['/payment-records'], { queryParams: { type: 'dues' } }),
      },
      {
        path: 'fee-payments',
        redirectTo: () =>
          inject(Router).createUrlTree(['/payment-records'], { queryParams: { type: 'fees' } }),
      },
      {
        path: 'tournament',
        loadComponent: () =>
          import('./tournaments/tournament-home/tournament-home.component').then(
            (m) => m.TournamentHomeComponent,
          ),
      },
      {
        path: 'tournament/create',
        loadComponent: () =>
          import('./tournaments/tournament-create/tournament-create.component').then(
            (m) => m.TournamentCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'tournament/edit/:id',
        loadComponent: () =>
          import('./tournaments/tournament-create/tournament-create.component').then(
            (m) => m.TournamentCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'tournament-signup',
        redirectTo: () =>
          inject(Router).createUrlTree(['/signups'], { queryParams: { type: 'tournaments' } }),
      },
      {
        path: 'tournament/scores',
        loadComponent: () =>
          import('./tournaments/tournament-scorecard-create/tournament-scorecard-create.component').then(
            (m) => m.TournamentScorecardCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'golfer',
        loadComponent: () =>
          import('./golfers/golfer-home/golfer-home.component').then((m) => m.GolferHomeComponent),
      },
      {
        path: 'golfer-search',
        loadComponent: () =>
          import('./golfers/golfer-search/golfer-search.component').then(
            (m) => m.GolferSearchComponent,
          ),
      },
      {
        path: 'golfer/qualifying',
        loadComponent: () =>
          import('./golfers/qualifying-scores-create/qualifying-scores-create.component').then(
            (m) => m.QualifyingScoresCreateComponent,
          ),
        canActivate: [authGuard],
      },
      {
        path: 'auth/login',
        loadComponent: () => import('./auth/login/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'auth/manage',
        loadComponent: () =>
          import('./auth/user-manage/user-manage.component').then((m) => m.UserManageComponent),
        canActivate: [authGuard],
        data: { adminOnly: true },
      },
      // {
      //   path: 'auth/user',
      //   loadComponent: () => import('undefined').then((m) => m.UserHomeComponent),
      //   canActivate: [authGuard],
      // },
      {
        path: 'season/setup',
        loadComponent: () =>
          import('./seasons/season-setup/season-setup.component').then(
            (m) => m.SeasonSetupComponent,
          ),
        canActivate: [authGuard],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
