import { buildApp } from './app.ts'
import { config, dataKey } from './config.ts'
import { openDatabase } from './database.ts'
import { isEmpty } from './seeding.ts'

const db = await openDatabase()
const app = await buildApp({ db, key: dataKey(), origins: config.origins, demoAccess: config.demoAccess, log: true })
if (await isEmpty(db)) app.log.warn('The database is empty: run "npm run seed" for demo data or "npm run password" for the first administrator')
await app.listen({ port: config.port, host: config.host })

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close()
    await db.close()
    process.exit(0)
  })
}
