import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';

import { environment } from 'src/environments/environment';
import { routes } from './app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { errorInterceptor } from './shared/error/error-interceptor';
import { AppPreset } from './theme/preset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(withXhr(), withInterceptors([authInterceptor, errorInterceptor])),
    providePrimeNG({
      license: environment.primeuiLicense,
      theme: {
        preset: AppPreset,
        options: {
          prefix: 'p',
          darkModeSelector: '.dark',
          cssLayer: {
            name: 'primeng',
            // Same order as the @layer statement in styles.css
            order:
              'properties, theme, base, primeng, v3-preflight, primeicons, primeng-overrides, components, utilities',
          },
        },
      },
      ripple: true,
    }),
    MessageService,
  ],
};
