import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('../frontend/src', import.meta.url)), vitest: fileURLToPath(new URL('./node_modules/vitest', import.meta.url)) } },
  server: { fs: { allow: ['..'] } },
  test: { include: ['test/**/*.test.ts'], testTimeout: 30000, hookTimeout: 60000 },
})
