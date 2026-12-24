/** npm run seed: fills an empty database with fictional people for the demo */
import { buildFullSeed } from '@/core/seedStudy'
import { dataKey } from './config.ts'
import { openDatabase } from './database.ts'
import { seedDemo } from './seeding.ts'

const db = await openDatabase()
try {
  await seedDemo(db, dataKey(), buildFullSeed(new Date()), 'demo1234')
  console.log('Demo data is ready')
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
}
await db.close()
