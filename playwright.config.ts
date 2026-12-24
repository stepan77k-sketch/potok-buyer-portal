import { defineConfig } from '@playwright/test'

const live = process.env.DEMO_URL
const baseURL = live ?? 'http://127.0.0.1:4173/'

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
    browserName: 'chromium',
    locale: 'ru-RU',
    acceptDownloads: true,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: live
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
        url: baseURL,
        reuseExistingServer: false,
      },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 980 } } },
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
})
