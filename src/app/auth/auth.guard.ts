import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

/**
 * Requires a logged-in user; routes with `data: { adminOnly: true }` also require an admin.
 * Redirects to the login page or the home page otherwise.
 */
export const authGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const user = inject(AuthService).user();

  if (!user) {
    return router.createUrlTree(['/auth/login']);
  }

  if (route.data && route.data['adminOnly'] && !user.is_admin) {
    return router.createUrlTree(['/']);
  }

  return true;
};
