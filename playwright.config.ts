import { defineConfig, devices } from '@playwright/test';

// End-to-end tests (tests/e2e): real browsers against the REAL build, served the way Cloudflare
// will serve it (`wrangler dev` applies dist/_headers, so the CSP is part of what is tested).
//
//   npm run e2e            build, then every project
//   npx playwright test --project=webkit tests/e2e/galaxy.spec.ts     one slice (build first)
//
// Not part of `npm run verify`: browsers are slow and occasionally flaky, and `verify` is the
// required check. CI runs this as its own, non-required job (.github/workflows/e2e.yml).

const PORT = 8799;
// HTTPS, with wrangler's self-signed certificate: the CSP says `upgrade-insecure-requests`, and
// WebKit honours that even on a loopback address, so over plain HTTP no stylesheet or script loads.
const ORIGIN = `https://127.0.0.1:${PORT}`;
const CI = Boolean(process.env.CI);

// Headless Chromium draws WebGL on the CPU unless told otherwise. On Allen's Windows machine it uses the
// GPU; CI has none, and E2E_SOFTWARE_GL=1 does the same locally, to see what CI sees.
const GPU = !CI && !process.env.E2E_SOFTWARE_GL && process.platform === 'win32';
const chromium = {
  launchOptions: {
    args: GPU
      ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  },
};

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  // Pages draw on the CPU here, and two at once is plenty; the local machine is someone's computer
  // while this runs.
  workers: CI ? 2 : '25%',
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: ORIGIN,
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1000, height: 640 },
        ...chromium,
      },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], viewport: { width: 1000, height: 640 } },
    },
    // A phone: narrow, touch, the words in the lower half.
    { name: 'phone', use: { ...devices['Pixel 7'], ...chromium } },
  ],
  webServer: {
    // A server of its own, on a port of its own, started fresh: wrangler reads the asset manifest
    // once, so a server that was already running would serve the build before this one.
    command: `npx wrangler dev --port ${PORT} --ip 127.0.0.1 --local-protocol https --show-interactive-dev-session=false`,
    url: `${ORIGIN}/`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    // Silent unless asked: with a self-signed certificate workerd reports every connection a
    // browser opens as a TLS error, hundreds of lines that bury the test results. If the server
    // does not come up, run again with E2E_SERVER_LOG=1 to hear what it says.
    stdout: 'ignore',
    stderr: process.env.E2E_SERVER_LOG ? 'pipe' : 'ignore',
    timeout: 120_000,
    env: { WRANGLER_SEND_METRICS: 'false' },
  },
});
