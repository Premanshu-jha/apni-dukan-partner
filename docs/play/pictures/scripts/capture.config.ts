import { defineConfig } from '@playwright/test'

/** Runs only the picture capture, against a preview already running (run.sh starts it). 360 x 640 at 4x. */
export default defineConfig({
  testDir: './e2e',
  testMatch: /play-pictures\.capture\.ts$/,
  workers: 1,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${process.env.E2E_PORT}`,
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 4,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
    geolocation: { latitude: 17.503, longitude: 78.541, accuracy: 20 },
    permissions: ['geolocation'],
    launchOptions: { executablePath: process.env.CHROMIUM },
  },
})
