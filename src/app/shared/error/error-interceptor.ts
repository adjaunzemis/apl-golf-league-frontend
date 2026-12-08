import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { formatErrorDetail } from './error-handling/error-detail';
import { retrySafeRequests } from './error-handling/retry-safe-requests';
import { NotificationService } from 'src/app/notifications/notification.service';

/**
 * Retries safe requests on transient errors (see `retrySafeRequests`), then shows an error
 * notification for a request that still failed and rethrows the error.
 *
 * This is the one place that shows HTTP errors: components handle a failed request (reset state,
 * log) without showing another notification for it, unless they have something to add that the
 * API's message can't say (e.g. that an earlier request in the same action did succeed).
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notificationService = inject(NotificationService);

  return next(req).pipe(
    retrySafeRequests(req),
    catchError((error: HttpErrorResponse) => {
      const errorSummary = 'Error';
      const errorMessage =
        formatErrorDetail(error.error?.detail) ??
        'Uh oh... An unknown error occurred! :( Please try again later. If this error persists, contact the webmaster.';
      notificationService.showError(errorSummary, errorMessage, 5000);
      return throwError(() => error);
    }),
  );
};
