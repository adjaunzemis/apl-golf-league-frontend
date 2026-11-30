import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { map, take } from 'rxjs';

import { AuthService } from 'src/app/auth/auth.service';
import { environment } from 'src/environments/environment';

/** While the site is in maintenance mode, sends non-admin users to the maintenance page. */
export const maintenanceGuard: CanActivateChildFn = () => {
  const router = inject(Router);

  return inject(AuthService).user.pipe(
    take(1),
    map((user) => {
      if (!environment.maintenance || (user != null && user.is_admin)) {
        return true;
      }
      return router.createUrlTree(['/maintenance']);
    }),
  );
};
