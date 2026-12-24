import type { Store, Table, Tables } from './db'

export type Seed = { [T in Table]: Tables[T][] }

/** The demo store of the browser and of the tests. `onChange` lets the demo keep it in the tab. */
export function memoryStore(data: Seed, onChange?: (data: Seed) => void): Store {
  const copy = <T,>(v: T): T => structuredClone(v)
  const rows = <T extends Table>(t: T) => data[t] as Tables[T][]
  return {
    async list(table, where = {}) {
      const tests = Object.entries(where).filter(([, v]) => v !== undefined)
      return copy(
        rows(table).filter((r) =>
          tests.every(([k, v]) => {
            const have = (r as unknown as Record<string, unknown>)[k]
            return Array.isArray(v) ? v.includes(have) : have === v
          }),
        ),
      )
    },
    async get(table, id) {
      return copy(rows(table).find((r) => r.id === id))
    },
    async insert(table, row) {
      rows(table).push(copy(row))
      onChange?.(data)
      return copy(row)
    },
    async update(table, id, patch) {
      const row = rows(table).find((r) => r.id === id)
      if (!row) throw new Error(`${table}/${id} not found`)
      Object.assign(row, copy(patch))
      onChange?.(data)
      return copy(row)
    },
    async remove(table, id) {
      const list = rows(table)
      const i = list.findIndex((r) => r.id === id)
      if (i >= 0) list.splice(i, 1)
      onChange?.(data)
    },
  }
}
