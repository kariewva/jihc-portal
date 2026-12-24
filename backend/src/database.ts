import { mkdirSync } from 'node:fs'
import { config } from './config.ts'
import type { Sql } from './pgStore.ts'
import { createSql } from './schema.ts'

export interface Database {
  sql: Sql
  /** everything inside is saved together or not at all */
  transaction<T>(run: (sql: Sql) => Promise<T>): Promise<T>
  close(): Promise<void>
}

const SERIALIZATION = new Set(['40001', '40P01'])

async function server(url: string): Promise<Database> {
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({ connectionString: url, max: 10 })
  return {
    sql: pool as unknown as Sql,
    async transaction(run) {
      for (let attempt = 1; ; attempt++) {
        const client = await pool.connect()
        try {
          await client.query('begin isolation level serializable')
          const result = await run(client as unknown as Sql)
          await client.query('commit')
          return result
        } catch (e) {
          await client.query('rollback').catch(() => undefined)
          if (!SERIALIZATION.has((e as { code?: string }).code ?? '') || attempt >= 5) throw e
        } finally {
          client.release()
        }
      }
    },
    close: () => pool.end(),
  }
}

/** PostgreSQL inside the process: nothing to install for development and tests; one transaction at a time */
export async function local(dir?: string): Promise<Database> {
  const { PGlite } = await import('@electric-sql/pglite')
  if (dir) mkdirSync(dir, { recursive: true })
  const db = await PGlite.create(dir ? { dataDir: dir } : {})
  await db.exec(createSql())
  return { sql: db as unknown as Sql, transaction: (run) => db.transaction((tx) => run(tx as unknown as Sql)) as never, close: () => db.close() }
}

export async function openDatabase(): Promise<Database> {
  if (!config.databaseUrl) return local(config.dataDir)
  const db = await server(config.databaseUrl)
  await db.sql.query(createSql())
  return db
}
