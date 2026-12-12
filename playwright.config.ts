import { defineConfig, devices } from '@playwright/test'

// e2e runs against an E2E=1 production build (`npm run e2e`), which never includes Google Analytics.
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4179', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
  ],
  webServer: { command: 'npx vite preview --port 4179 --strictPort', port: 4179, reuseExistingServer: !process.env.CI },
})
