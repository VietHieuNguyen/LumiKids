import { defineConfig } from '@playwright/test';

const journey = process.env.LUMI_JOURNEY === '1';
const productionBuild = journey || !!process.env.CI;
const stack = !journey && process.env.LUMI_STACK === '1';
const baseURL = stack ? 'http://127.0.0.1:13000'
  : productionBuild ? 'http://127.0.0.1:3415' : 'http://localhost:3000';

const screens = [
  { name: 'mobile', viewport: { width: 360, height: 800 } },
  { name: 'tablet', viewport: { width: 768, height: 1024 } },
  { name: 'desktop', viewport: { width: 1280, height: 720 } },
];
const browsers = process.env.PLAYWRIGHT_MATRIX === '1'
  ? [
      { name: 'chrome', use: { channel: 'chrome' } },
      { name: 'edge', use: { channel: 'msedge' } },
      { name: 'firefox', use: { browserName: 'firefox' as const } },
    ]
  : [{ name: 'chromium', use: { channel: process.env.PLAYWRIGHT_CHANNEL } }];

export default defineConfig({
  testDir: journey ? './qa/journey' : './qa/e2e',
  outputDir: journey ? 'test-results/classroom' : 'test-results/login',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: [
    ...(process.env.LUMI_JUNIT ? [['junit', { outputFile: process.env.LUMI_JUNIT }] as ['junit', { outputFile: string }]] : []),
    ['list'], ['html', { open: 'never', outputFolder: journey ? 'playwright-report-classroom' : 'playwright-report' }]],
  use: { baseURL, trace: journey ? 'off' : 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: stack ? undefined : {
    command: productionBuild
      ? 'pnpm --filter web exec next start -H 127.0.0.1 -p 3415'
      : 'pnpm dev:web',
    url: baseURL + '/login',
    reuseExistingServer: !productionBuild,
    timeout: 120_000,
  },
  projects: journey
    ? [{ name: 'classroom', use: { viewport: { width: 1280, height: 720 }, channel: process.env.PLAYWRIGHT_CHANNEL } }]
    : browsers.flatMap(browser => screens.map(({ name, viewport }) => ({
        name: browser.name + '-' + name,
        use: { ...browser.use, viewport },
      }))),
});
