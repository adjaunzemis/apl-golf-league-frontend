import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { exhaustMap, take } from 'rxjs/operators';

import { AuthService } from './auth.service';

/** Adds the logged-in user's bearer token to outgoing API requests. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  return inject(AuthService).user.pipe(
    take(1),
    exhaustMap((user) => {
      if (!user) {
        return next(request);
      }
      return next(request.clone({ setHeaders: { Authorization: `Bearer ${user.token}` } }));
    }),
  );
};
