import type { Table } from '@/core/db'
import type { Seed } from '@/core/memoryStore'
import { hashPassword } from './auth.ts'
import type { Database } from './database.ts'
import { pgStore } from './pgStore.ts'
import { schema } from './schema.ts'

export async function isEmpty(db: Database) {
  return !(await db.sql.query('select 1 from users limit 1')).rows.length
}
/** Fictional people for development. Never runs over a database that already has users. */
export async function seedDemo(db: Database, key: Buffer, seed: Seed, password?: string) {
  if (!(await isEmpty(db))) throw new Error('The database already has users: demo data is only for an empty one')
  await db.transaction(async (sql) => {
    const store = pgStore(sql, key)
    for (const table of Object.keys(schema) as Table[]) for (const row of seed[table]) await store.insert(table, row as never)
    if (!password) return
    const hash = await hashPassword(password)
    for (const u of seed.users) await sql.query('insert into credentials (user_id, password_hash) values ($1, $2)', [u.id, hash])
  })
}
