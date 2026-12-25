import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from 'src/environments/environment';
import { PayPalConfig, PayPalNamespace } from './paypal.model';

const SDK_URL = 'https://www.paypal.com/sdk/js';

/** The SDK's script URL for this API's PayPal app: Buttons only, no Pay Later or card buttons. */
export function paypalSdkUrl(config: PayPalConfig): string {
  return (
    `${SDK_URL}?client-id=${encodeURIComponent(config.client_id)}` +
    `&currency=${encodeURIComponent(config.currency)}` +
    '&components=buttons&disable-funding=paylater,card'
  );
}

/**
 * Loads PayPal's JavaScript SDK with the client id from `GET /payments/paypal/config`, so each
 * build uses its API's PayPal app: sandbox on staging and in development, live in production.
 * Nothing in the frontend names a client id (backend #505).
 *
 * Loaded once per page and shared by the payment dialogs. A failed load is forgotten, so the next
 * `load()` tries again. If `window.paypal` already exists (the visual tests' stand-in), it's used.
 */
@Injectable({ providedIn: 'root' })
export class PayPalSdkService {
  private http = inject(HttpClient);
  private document = inject(DOCUMENT);
  private loading?: Promise<PayPalNamespace>;

  load(): Promise<PayPalNamespace> {
    this.loading ??= this.loadSdk().catch((err: unknown) => {
      this.loading = undefined;
      throw err;
    });
    return this.loading;
  }

  private get loaded(): PayPalNamespace | undefined {
    return (this.document.defaultView as { paypal?: PayPalNamespace } | null)?.paypal;
  }

  private async loadSdk(): Promise<PayPalNamespace> {
    const existing = this.loaded;
    if (existing) return existing;

    const config = await firstValueFrom(
      this.http.get<PayPalConfig>(environment.apiUrl + 'payments/paypal/config'),
    );
    await this.addScript(paypalSdkUrl(config));
    const paypal = this.loaded;
    if (!paypal) throw new Error("PayPal's SDK loaded but didn't define `paypal`");
    return paypal;
  }

  private addScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        reject(new Error(`Couldn't load PayPal's SDK from ${SDK_URL}`));
      };
      this.document.head.appendChild(script);
    });
  }
}
