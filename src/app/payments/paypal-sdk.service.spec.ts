import { DOCUMENT } from '@angular/common';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { PayPalSdkService, paypalSdkUrl } from './paypal-sdk.service';
import { PayPalConfig, PayPalNamespace } from './paypal.model';
import { api, setupServiceTest } from '../testing/service-testing';

const CONFIG: PayPalConfig = {
  client_id: 'sandbox-client-id',
  environment: 'sandbox',
  currency: 'USD',
};

describe('paypalSdkUrl', () => {
  it("uses the API's client id and currency, with Buttons only", () => {
    expect(paypalSdkUrl(CONFIG)).toBe(
      'https://www.paypal.com/sdk/js?client-id=sandbox-client-id&currency=USD' +
        '&components=buttons&disable-funding=paylater,card',
    );
  });

  it('escapes the client id', () => {
    expect(paypalSdkUrl({ ...CONFIG, client_id: 'a&b=c' })).toContain('client-id=a%26b%3Dc&');
  });
});

describe('PayPalSdkService', () => {
  let service: PayPalSdkService;
  let http: HttpTestingController;
  let document: Document;
  const fakePayPal: PayPalNamespace = { Buttons: vi.fn() };
  const win = () => globalThis as { paypal?: PayPalNamespace };

  beforeEach(() => {
    ({ service, http } = setupServiceTest(PayPalSdkService));
    document = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    http.verify();
    delete win().paypal;
    document.head
      .querySelectorAll('script[src^="https://www.paypal.com"]')
      .forEach((s) => s.remove());
  });

  const sdkScripts = () =>
    Array.from(
      document.head.querySelectorAll<HTMLScriptElement>('script[src^="https://www.paypal.com"]'),
    );

  /** Answers the config request, then lets the next microtasks run. */
  const respondWithConfig = async (config: PayPalConfig = CONFIG) => {
    http.expectOne(api('payments/paypal/config')).flush(config);
    await Promise.resolve();
    await Promise.resolve();
  };

  /** The SDK's script loads and defines `paypal`. */
  const scriptLoads = (script: HTMLScriptElement) => {
    win().paypal = fakePayPal;
    script.dispatchEvent(new Event('load'));
  };

  it("adds PayPal's script with the API's client id, then resolves with `paypal`", async () => {
    const loaded = service.load();
    await respondWithConfig();

    const [script] = sdkScripts();
    expect(script.src).toBe(paypalSdkUrl(CONFIG));
    expect(script.async).toBe(true);
    scriptLoads(script);

    await expect(loaded).resolves.toBe(fakePayPal);
  });

  it('loads once for every caller', async () => {
    const first = service.load();
    const second = service.load();
    await respondWithConfig();
    scriptLoads(sdkScripts()[0]);

    await expect(first).resolves.toBe(fakePayPal);
    await expect(second).resolves.toBe(fakePayPal);
    await expect(service.load()).resolves.toBe(fakePayPal);
    expect(sdkScripts()).toHaveLength(1);
  });

  it('uses a `paypal` that is already there', async () => {
    win().paypal = fakePayPal;

    await expect(service.load()).resolves.toBe(fakePayPal);
    expect(sdkScripts()).toHaveLength(0);
  });

  it("rejects if the config doesn't load, and tries again next time", async () => {
    const failed = service.load();
    http
      .expectOne(api('payments/paypal/config'))
      .flush(
        { detail: "PayPal payments aren't set up on this server" },
        { status: 503, statusText: 'Service Unavailable' },
      );

    await expect(failed).rejects.toBeTruthy();
    expect(sdkScripts()).toHaveLength(0);

    const retried = service.load();
    await respondWithConfig();
    scriptLoads(sdkScripts()[0]);
    await expect(retried).resolves.toBe(fakePayPal);
  });

  it("rejects and removes the script if PayPal's SDK doesn't load", async () => {
    const failed = service.load();
    await respondWithConfig();
    sdkScripts()[0].dispatchEvent(new Event('error'));

    await expect(failed).rejects.toThrow("Couldn't load PayPal's SDK");
    expect(sdkScripts()).toHaveLength(0);

    const retried = service.load();
    await respondWithConfig();
    expect(sdkScripts()).toHaveLength(1);
    scriptLoads(sdkScripts()[0]);
    await expect(retried).resolves.toBe(fakePayPal);
  });

  it('rejects if the script loads without defining `paypal`', async () => {
    const failed = service.load();
    await respondWithConfig();
    sdkScripts()[0].dispatchEvent(new Event('load'));

    await expect(failed).rejects.toThrow("didn't define `paypal`");
  });
});
