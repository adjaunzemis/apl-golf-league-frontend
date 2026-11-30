import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { delayedRetry } from './error-handling/delayed-retry';
import { NotificationService } from 'src/app/notifications/notification.service';

/** Shows an error notification for failed API requests, then rethrows the error. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificationService = inject(NotificationService);

  return next(req).pipe(
    delayedRetry(1000, 3),
    catchError((error: HttpErrorResponse) => {
      const errorSummary = 'Error';
      let errorMessage =
        'Uh oh... An unknown error occurred! :( Please try again later. If this error persists, contact the webmaster.';
      if (error.error?.detail) {
        errorMessage = error.error.detail;
      }
      notificationService.showError(errorSummary, errorMessage, 5000);
      return throwError(() => error);
    }),
  );
};
