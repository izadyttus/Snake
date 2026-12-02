import { defineConfig, devices } from '@playwright/test';

const SERVER_PORT = 8787;
const CLIENT_PORT = 4173;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  testIgnore: 'local.spec.ts',   // gra lokalna: playwright.local.config.ts (bez serwerów)
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${CLIENT_PORT}`,
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: 'npm run build -w server && node server/dist/index.js',
      cwd: '..',
      url: `http://localhost:${SERVER_PORT}/health`,
      env: { PORT: String(SERVER_PORT), SNAKE_FAST: '1' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run build -w client && npm exec -w client -- vite preview --port ${CLIENT_PORT} --strictPort`,
      cwd: '..',
      url: `http://localhost:${CLIENT_PORT}`,
      env: { VITE_SERVER_URL: `http://localhost:${SERVER_PORT}` },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
