import { defineConfig } from '@playwright/test';

const journey = process.env.LUMI_JOURNEY === '1';
const productionBuild = journey || !!process.env.CI;
const baseURL = productionBuild ? 'http://127.0.0.1:3415' : 'http://localhost:3000';

export default defineConfig({
  testDir: journey ? './qa/journey' : './qa/e2e',
  outputDir: journey ? 'test-results/classroom' : 'test-results/login',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never', outputFolder: journey ? 'playwright-report-classroom' : 'playwright-report' }]],
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL, trace: journey ? 'off' : 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: productionBuild
      ? 'pnpm --filter web exec next start -H 127.0.0.1 -p 3415'
      : 'pnpm dev:web',
    url: baseURL + '/login',
    reuseExistingServer: !productionBuild,
    timeout: 120_000,
  },
  projects: journey ? [{ name: 'classroom', use: { viewport: { width: 1280, height: 720 } } }] : [
    { name: 'mobile', use: { viewport: { width: 360, height: 800 } } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
});
