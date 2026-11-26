import { defineConfig } from 'vite'
import { playgroundPlugin } from './server/playground-plugin.ts'
import { assetDeliveryPlugin } from './server/asset-delivery.ts'

export default defineConfig({
  plugins: [assetDeliveryPlugin(), playgroundPlugin()],
  build: { target: 'es2020', cssTarget: 'safari15' },
  worker: { format: 'es' },
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
})
