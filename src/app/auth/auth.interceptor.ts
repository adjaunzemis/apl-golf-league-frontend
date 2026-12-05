import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';

import { AuthService } from './auth.service';

/** Adds the logged-in user's bearer token to outgoing API requests. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const user = inject(AuthService).user();
  if (!user) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${user.token}` } }));
};
