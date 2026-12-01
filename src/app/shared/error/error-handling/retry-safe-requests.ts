import { HttpErrorResponse, HttpRequest } from '@angular/common/http';
import { MonoTypeOperatorFunction, Observable, identity, retry, throwError, timer } from 'rxjs';

/** Methods that are safe to send again: they don't change anything on the server. */
const RETRYABLE_METHODS = new Set(['GET', 'HEAD']);

/** Network failure (status 0), rate limiting, or a server error: may succeed if sent again. */
export function isTransientError(error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse)) return false;
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

/**
 * Retries a failed request up to `count` times, `delayMs` apart, but only when that's safe:
 *
 * - Only `GET`/`HEAD`. A `POST`/`PUT`/`PATCH`/`DELETE` that timed out may have reached the server
 *   anyway, so sending it again could post scores or payments twice (see #265).
 * - Only transient errors (network, 429, 5xx). A 4xx means the request itself is wrong, so it would
 *   fail the same way again.
 *
 * Anything else, and the last failed retry, is passed straight through.
 */
export function retrySafeRequests<T>(
  req: HttpRequest<unknown>,
  count = 2,
  delayMs = 1000,
): MonoTypeOperatorFunction<T> {
  if (!RETRYABLE_METHODS.has(req.method.toUpperCase())) {
    return identity;
  }
  return retry<T>({
    count,
    delay: (error: unknown): Observable<number> =>
      isTransientError(error) ? timer(delayMs) : throwError(() => error),
  });
}
