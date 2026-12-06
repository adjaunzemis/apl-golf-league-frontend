import { test as base, expect, Page, PageScreenshotOptions } from '@playwright/test';

import { apiRoutes, NOW } from './api';

const API_HOST = 'api.e2e.test';

export interface VisualOptions {
  /** Seed a logged-in admin user before the app loads. */
  loggedIn: boolean;
}

/**
 * `test` with the app's API answered from fixtures (e2e/fixtures/api.ts), the
 * clock started at NOW, and any other external request (PayPal, fonts) blocked.
 * A test fails if the page called an API route that has no fixture.
 */
export const test = base.extend<VisualOptions & { unmatched: string[] }>({
  loggedIn: [false, { option: true }],

  unmatched: [
    async ({ page, loggedIn }, use) => {
      const unmatched: string[] = [];

      // Start the clock at NOW but let it run, so animations (Chart.js) finish
      await page.clock.install({ time: NOW });
      await page.clock.resume();
      if (loggedIn) {
        await page.addInitScript(
          (expires) => {
            localStorage.setItem(
              'aplGolfUserData',
              JSON.stringify({
                id: 1,
                username: 'admin',
                email: 'admin@example.com',
                name: 'Admin User',
                disabled: false,
                is_admin: true,
                edit_flights: true,
                edit_tournaments: true,
                edit_payments: true,
                _token: 'e2e-token',
                _tokenExpirationDate: expires,
              }),
            );
          },
          new Date(NOW.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        );
      }

      await page.route(
        (url) => url.hostname !== 'localhost',
        async (route) => {
          const request = route.request();
          const url = new URL(request.url());
          if (url.hostname !== API_HOST) {
            return route.abort();
          }
          const path = url.pathname.replace(/^\//, '');
          for (const { method, pattern, respond } of apiRoutes) {
            const match = pattern.exec(path);
            if (match && method === request.method()) {
              const body = respond(match, url.searchParams);
              return route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify(body),
              });
            }
          }
          unmatched.push(`${request.method()} /${path}${url.search}`);
          return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
        },
      );

      const pageErrors: string[] = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));

      await use(unmatched);

      expect(unmatched, 'API calls without a fixture in e2e/fixtures/api.ts').toEqual([]);
      expect(pageErrors, 'Uncaught errors in the page').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/**
 * Opens `url`, waits for the app to settle (no pending requests, no
 * skeletons), and compares a full-page screenshot with the baseline `name`.
 */
export async function expectPage(
  page: Page,
  url: string,
  name: string,
  options: PageScreenshotOptions = {},
): Promise<void> {
  await page.goto(url);
  await settle(page);
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true, ...options });
}

/** Waits until the network is idle and no loading skeletons are showing. */
export async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  // Chart.js animates after drawing: wait until every canvas stops changing
  if ((await page.locator('canvas').count()) > 0) {
    await expect
      .poll(
        async () => {
          const snapshot = () =>
            page
              .locator('canvas')
              .evaluateAll((canvases) =>
                canvases.map((c) => (c as HTMLCanvasElement).toDataURL()).join(),
              );
          const before = await snapshot();
          await page.waitForTimeout(300);
          return before === (await snapshot());
        },
        { message: 'charts to finish animating', timeout: 10_000 },
      )
      .toBe(true);
  }
}
