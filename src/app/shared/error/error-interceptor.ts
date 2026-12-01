import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { retrySafeRequests } from './error-handling/retry-safe-requests';
import { NotificationService } from 'src/app/notifications/notification.service';

/**
 * Retries safe requests on transient errors (see `retrySafeRequests`), then shows an error
 * notification for a request that still failed and rethrows the error.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificationService = inject(NotificationService);

  return next(req).pipe(
    retrySafeRequests(req),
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
