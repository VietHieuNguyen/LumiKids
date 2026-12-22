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
  outputDir: journey ? process.env.LUMI_JOURNEY_OUTPUT || 'test-results/journey/artifacts' : 'test-results/login',
  forbidOnly: !!process.env.CI,
  workers: journey ? 1 : 2,
  retries: 0,
  timeout: journey ? 120_000 : 30_000,
  reporter: [
    ...(journey ? [['json', { outputFile: process.env.LUMI_JSON || 'test-results/journey/results.json' }] as ['json', { outputFile: string }]] : []),
    ...(process.env.LUMI_JUNIT ? [['junit', { outputFile: process.env.LUMI_JUNIT }] as ['junit', { outputFile: string }]] : []),
    ['list'], ['html', { open: 'never', outputFolder: journey ? 'playwright-report-journey' : 'playwright-report' }]],
  use: { baseURL, actionTimeout: 15_000, trace: journey ? 'off' : 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: stack ? undefined : {
    command: productionBuild
      ? 'pnpm --filter web exec next start -H 127.0.0.1 -p 3415'
      : 'pnpm dev:web',
    url: baseURL + '/login',
    reuseExistingServer: !productionBuild,
    timeout: 120_000,
  },
  projects: journey
    ? [{ name: 'journey', use: { viewport: { width: 1280, height: 720 }, channel: process.env.PLAYWRIGHT_CHANNEL } }]
    : browsers.flatMap(browser => screens.map(({ name, viewport }) => ({
        name: browser.name + '-' + name,
        use: { ...browser.use, viewport },
      }))),
});
