import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import type { Store, Table } from '@/core/db'
import { quoted, schema, snake } from './schema.ts'

export interface Sql { query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }

/** AES-256-GCM; the table and the column are part of the check, so a value cannot be moved to another field */
export function cipher(key: Buffer) {
  return {
    lock(v: string, place: string) {
      const iv = randomBytes(12)
      const c = createCipheriv('aes-256-gcm', key, iv).setAAD(Buffer.from(place))
      return Buffer.concat([iv, c.update(v, 'utf8'), c.final(), c.getAuthTag()]).toString('base64')
    },
    open(v: string, place: string) {
      const raw = Buffer.from(v, 'base64')
      const d = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12)).setAAD(Buffer.from(place)).setAuthTag(raw.subarray(-16))
      return Buffer.concat([d.update(raw.subarray(12, -16)), d.final()]).toString('utf8')
    },
  }
}

export function pgStore(sql: Sql, key: Buffer): Store {
  const secret = cipher(key)
  // one connection answers one question at a time
  let line: Promise<unknown> = Promise.resolve()
  const ask = (text: string, params: unknown[] = []) => {
    const next = line.then(() => sql.query(text, params))
    line = next.catch(() => undefined)
    return next
  }
  const kindOf = (table: Table, k: string) => {
    if (k === 'id') return 'text'
    const col = (schema[table] as Record<string, { kind: string }>)[k]
    // names of columns never come from a request unchecked
    if (!col) throw new Error(`Unknown column ${table}.${k}`)
    return col.kind
  }
  const write = (table: Table, k: string, v: unknown) => {
    const kind = kindOf(table, k)
    if (v === undefined || v === null) return null
    if (kind === 'json') return JSON.stringify(v)
    return kind === 'secret' ? secret.lock(String(v), `${table}.${k}`) : v
  }
  const read = (table: Table, row: Record<string, unknown>) => {
    const out: Record<string, unknown> = { id: row.id }
    for (const k of Object.keys(schema[table])) {
      const v = row[snake(k)]
      if (v !== null && v !== undefined) out[k] = kindOf(table, k) === 'secret' ? secret.open(String(v), `${table}.${k}`) : v
    }
    return out
  }
  const list: Store['list'] = async (table, where = {}) => {
    const tests = Object.entries(where).filter(([, v]) => v !== undefined)
    const open = tests.filter(([k]) => kindOf(table, k) !== 'secret')
    const params: unknown[] = []
    const sqlWhere = open.map(([k, v]) => {
      params.push(v)
      return `${quoted(k)} ${Array.isArray(v) ? `= any($${params.length})` : `= $${params.length}`}`
    })
    const { rows } = await ask(`select * from ${quoted(table)}${sqlWhere.length ? ` where ${sqlWhere.join(' and ')}` : ''}`, params)
    const hidden = tests.filter(([k]) => kindOf(table, k) === 'secret')
    return rows.map((r) => read(table, r)).filter((r) => hidden.every(([k, v]) => (Array.isArray(v) ? v.includes(r[k]) : r[k] === v))) as never
  }
  const get: Store['get'] = async (table, id) => {
    const { rows } = await ask(`select * from ${quoted(table)} where id = $1`, [id])
    return (rows[0] ? read(table, rows[0]) : undefined) as never
  }
  return {
    list,
    get,
    async insert(table, row) {
      const cols = Object.keys(row).filter((k) => (row as unknown as Record<string, unknown>)[k] !== undefined)
      const values = cols.map((k) => write(table, k, (row as unknown as Record<string, unknown>)[k]))
      const { rows } = await ask(`insert into ${quoted(table)} (${cols.map(quoted).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning *`, values)
      return read(table, rows[0]) as never
    },
    async update(table, id, patch) {
      const cols = Object.keys(patch).filter((k) => k !== 'id')
      if (!cols.length) return (await get(table, id)) as never
      const values = cols.map((k) => write(table, k, (patch as unknown as Record<string, unknown>)[k]))
      const { rows } = await ask(`update ${quoted(table)} set ${cols.map((k, i) => `${quoted(k)} = $${i + 2}`).join(', ')} where id = $1 returning *`, [id, ...values])
      if (!rows[0]) throw new Error(`${table}/${id} not found`)
      return read(table, rows[0]) as never
    },
    async remove(table, id) {
      await ask(`delete from ${quoted(table)} where id = $1`, [id])
    },
  }
}
