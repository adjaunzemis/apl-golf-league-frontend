import { defineConfig, devices } from '@playwright/test';

/**
 * Visual regression tests (e2e/). Screenshots are compared against baselines
 * rendered on Linux in the Playwright Docker image, so run them with
 * `npm run e2e` (which builds, then runs Playwright in that image), not with
 * a bare `npx playwright test` on Windows or macOS. See AGENTS.md (Testing).
 */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/test-results',
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'e2e/report', open: 'never' }]],
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      // Rendering in the Docker image is deterministic, so no pixel may change.
      // A ratio allowance would hide small changes, like a recolored tab
      // underline, and the default per-pixel tolerance (0.2) treats colors of
      // similar brightness as equal (it can't tell Aura's emerald from blue).
      maxDiffPixels: 0,
      threshold: 0.05,
    },
  },
  use: {
    baseURL: 'http://localhost:4300',
    trace: 'retain-on-failure',
    // The league's timezone; the Docker image otherwise runs in UTC
    timezoneId: 'America/New_York',
    locale: 'en-US',
  },
  projects: [
    {
      name: 'desktop-light',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 900 },
        colorScheme: 'light',
      },
    },
    {
      name: 'desktop-dark',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 900 },
        colorScheme: 'dark',
      },
    },
    {
      // Chromium with a phone viewport and touch; same engine as the Docker image
      name: 'mobile-light',
      use: { ...devices['Pixel 7'], colorScheme: 'light' },
    },
    {
      name: 'mobile-dark',
      use: { ...devices['Pixel 7'], colorScheme: 'dark' },
    },
  ],
  webServer: {
    command: 'node e2e/serve.mjs dist/e2e/browser 4300',
    url: 'http://localhost:4300',
    reuseExistingServer: !process.env['CI'],
  },
});
