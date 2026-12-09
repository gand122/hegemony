import { defineConfig } from '@playwright/test'

const publishedURL = process.env.PAGES_TEST_URL
const localURL = 'http://127.0.0.1:4173/hegemony/'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: publishedURL ?? localURL,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    launchOptions: {
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
        : {}),
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: publishedURL ? undefined : {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: localURL,
    reuseExistingServer: false,
  },
})
