import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4322',
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: 'node scripts/servidor-estatico.mjs',
    url: 'http://127.0.0.1:4322/crear',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
