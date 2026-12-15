import { defineConfig } from '@playwright/test';

const baseURL = process.env.CI ? 'http://127.0.0.1:3415' : 'http://localhost:3000';

export default defineConfig({
  testDir: './qa/e2e',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: process.env.CI
      ? 'pnpm --filter web exec next start -H 127.0.0.1 -p 3415'
      : 'pnpm dev:web',
    url: baseURL + '/login',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    { name: 'mobile', use: { viewport: { width: 360, height: 800 } } },
    { name: 'tablet', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
  ],
});
