import { defineConfig, devices } from '@playwright/test';

// Gra lokalna: jeden plik snake.html otwierany z file:// — bez serwerów. Build testowy (maxTurns 3) w globalSetup.
export default defineConfig({
  testDir: '.',
  testMatch: 'local.spec.ts',
  globalSetup: './local.setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { ...devices['Desktop Chrome'] },
});
