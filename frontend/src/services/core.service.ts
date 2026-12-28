/** The one door to the core: the demo runs an operation in the browser, the real portal calls the backend */
import type { Ctx, Store } from '@/core/db'
import { memoryStore, type Seed } from '@/core/memoryStore'
import { routes, type OpInput, type OpName, type OpResult } from '@/core/routes'
import { ApiError } from '@/core/errors'
import { isoDay, say, short } from '@/core/kit'
import { buildSeed, DEMO_STUDENT } from '@/core/seed'
import { demoOriginal, localizeDemo } from '@/mocks/demoI18n'
import { demoUsers } from '@/mocks/data'
import { sessionUser } from '@/mocks/mockSession'
import { clockNow } from '@/utils/clock'
import { request } from './api/client'
import { USE_MOCKS, currentLocale } from './config'
import { buildAttendance, buildStudentGrades } from './mock/grades.mock'

const KEY = 'jihc.core.v7'
let store: Store | null = null

/** the demo student's own pages build their grades apart, so the record that parents and staff see takes its averages from them */
export function demoSeed(now: Date): Seed {
  const seed = buildSeed(now)
  const student = seed.students.find((s) => s.id === DEMO_STUDENT)!
  const grades = buildStudentGrades('sem-1')
  const visits = buildAttendance()
  student.average = Math.round(grades.reduce((sum, g) => sum + g.average, 0) / grades.length)
  if (visits.length) student.attendanceRate = Math.round((visits.filter((v) => v.status === 'present' || v.status === 'late').length / visits.length) * 100)
  return seed
}

/** the demo lives in the tab until the next day, so a request sent as a student waits for the parent */
function demoStore(): Store {
  if (store) return store
  const day = isoDay(clockNow())
  let data: Seed | undefined
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { day: string; data: Seed } | null
    if (saved?.day === day) data = saved.data
  } catch {
    // a broken copy is simply replaced
  }
  store = memoryStore(data ?? demoSeed(clockNow()), (d) => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ day, data: d }))
    } catch {
      // large attachments do not fit in the tab storage; the demo goes on without a saved copy
    }
  })
  return store
}
export function resetDemoCore() {
  store = null
  sessionStorage.removeItem(KEY)
}

/** A demo visitor is counted once per day, even across page refreshes. */
const pendingVisits = new Set<string>()
export async function recordDemoVisit(userId: string) {
  if (!USE_MOCKS) return
  const date = isoDay(clockNow())
  const id = `visit-${userId}-${date}`
  if (pendingVisits.has(id)) return
  pendingVisits.add(id)
  try {
    const db = demoStore()
    if (!(await db.get('visits', id))) await db.insert('visits', { id, userId, date })
  } finally {
    pendingVisits.delete(id)
  }
}
/** papers and state systems need the name as it is written, not its demo translation */
const AS_WRITTEN = new Set<OpName>(['govStudent', 'govExport', 'certificateFacts'])

type Args<K extends OpName> = undefined extends OpInput<K> ? [input?: OpInput<K>] : [input: OpInput<K>]

export async function call<K extends OpName>(name: K, ...[input]: Args<K>): Promise<OpResult<K>> {
  const { method, path } = routes[name]
  const run = routes[name].run as (ctx: Ctx, input: unknown) => Promise<unknown>
  if (USE_MOCKS) {
    const u = sessionUser()
    const locale = currentLocale()
    if (!u) throw new ApiError(401, 'UNAUTHORIZED', say({ locale }, ['Войдите в портал', 'Порталға кіріңіз', 'Sign in first']))
    await recordDemoVisit(u.id)
    const known = await demoStore().get('users', u.id)
    const actor = { id: u.id, role: u.role, name: u.name || short(demoUsers[u.role].lastName), gender: u.gender, permissions: known?.permissions ?? [] }
    const result = await run({ db: demoStore(), actor, now: clockNow(), locale }, demoOriginal(input ?? {}))
    return (AS_WRITTEN.has(name) ? result : localizeDemo(result)) as OpResult<K>
  }
  const rest: Record<string, unknown> = { ...(input as object) }
  const url = path.replace(/:(\w+)/g, (_, k: string) => {
    const v = rest[k]
    delete rest[k]
    return encodeURIComponent(String(v))
  })
  const plain = method === 'GET' || method === 'DELETE'
  return request<OpResult<K>>(url, { method, ...(plain ? { query: rest as Record<string, string> } : { body: rest }) })
}

