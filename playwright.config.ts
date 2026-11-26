import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 45_000,
  use: { baseURL: 'http://127.0.0.1:5198', viewport: { width: 1440, height: 1050 }, launchOptions: { args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] } },
  webServer: { command: 'npm run dev -- --port 5198 --strictPort', url: 'http://127.0.0.1:5198', reuseExistingServer: !process.env.CI },
})
