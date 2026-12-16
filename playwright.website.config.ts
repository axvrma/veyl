import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/website',
  outputDir: 'test-results/website',
  timeout: 30000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: false,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm preview:website',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
  },
  reporter: 'list',
});
