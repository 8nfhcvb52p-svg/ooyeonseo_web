import { defineConfig } from 'vite'
import { playgroundPlugin } from './server/playground-plugin.ts'
import { assetDeliveryPlugin } from './server/asset-delivery.ts'

export default defineConfig({
  // GitHub Actions supplies the Pages subpath; local development stays at /.
  base: process.env.PAGES_BASE_PATH || '/',
  plugins: [assetDeliveryPlugin(), playgroundPlugin()],
  build: { target: 'es2020', cssTarget: 'safari15' },
  worker: { format: 'es' },
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
})
