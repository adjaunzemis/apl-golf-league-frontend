import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs';

import { AuthService } from 'src/app/auth/auth.service';

/** Restricts unfinished pages to admins; everyone else sees the under-construction page. */
export const underConstructionGuard: CanActivateFn = () => {
  const router = inject(Router);

  return inject(AuthService).user.pipe(
    take(1),
    map((user) => {
      if (user != null && user.is_admin) {
        return true;
      }
      return router.createUrlTree(['/under-construction']);
    }),
  );
};
