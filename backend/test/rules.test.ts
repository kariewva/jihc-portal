import { randomBytes } from 'node:crypto'
import { afterAll } from 'vitest'
import { coreRules } from '@/core/rules'
import { buildSeed } from '@/core/seed'
import { local } from '../src/database.ts'
import { pgStore } from '../src/pgStore.ts'
import { quoted, schema } from '../src/schema.ts'
import { seedDemo } from '../src/seeding.ts'

const key = randomBytes(32)
const db = await local()
afterAll(() => db.close())

/** the same checks the browser store passes */
coreRules('PostgreSQL', async (now) => {
  await db.sql.query(`truncate ${Object.keys(schema).map(quoted).join(', ')} cascade`)
  await seedDemo(db, key, buildSeed(now))
  return pgStore(db.sql, key)
})
