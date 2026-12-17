import { defineConfig } from '@playwright/test'

const phone = (width: number, height: number) => ({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  expect: { timeout: 6_000 },
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL ?? 'http://localhost:4173/', timezoneId: 'Africa/Tunis', locale: 'en-GB', actionTimeout: 8_000 },
  webServer: process.env.BASE_URL ? undefined : { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: true },
  projects: [
    { name: 'small', use: phone(320, 568) },
    { name: 'medium', use: phone(390, 844) },
    { name: 'large', use: phone(430, 932) },
    { name: 'webkit', use: { ...phone(390, 844), browserName: 'webkit' } },
  ],
})
