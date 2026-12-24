import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = fileURLToPath(new URL('../.env', import.meta.url))
if (existsSync(file)) process.loadEnvFile(file)

const env = process.env
export const config = {
  databaseUrl: env.DATABASE_URL || undefined,
  dataDir: env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)),
  port: Number(env.PORT ?? 8000),
  host: env.HOST ?? '127.0.0.1',
  origins: (env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  demoAccess: env.DEMO_ACCESS === 'true',
}

/** a server database never starts without its own key; the local one uses a fixed key for fictional data */
export function dataKey(): Buffer {
  if (env.DATA_KEY) {
    const key = Buffer.from(env.DATA_KEY, 'base64')
    if (key.length !== 32) throw new Error('DATA_KEY has to be 32 bytes in base64')
    return key
  }
  if (config.databaseUrl) throw new Error('Set DATA_KEY: personal data is encrypted with it')
  return createHash('sha256').update('jihc local development').digest()
}
