import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEMO_STUDENT } from '@/core/seed'
import { buildFullSeed } from '@/core/seedStudy'
import { routes } from '@/core/routes'
import type { Role } from '@/types'
import { buildApp } from '../src/app.ts'
import { local, type Database } from '../src/database.ts'
import { seedDemo } from '../src/seeding.ts'

const key = randomBytes(32)
let db: Database
let app: Awaited<ReturnType<typeof buildApp>>
beforeAll(async () => {
  db = await local()
  await seedDemo(db, key, buildFullSeed(new Date()), 'demo1234')
  app = await buildApp({ db, key, origins: ['http://localhost:5173'], demoAccess: true })
})
afterAll(async () => { await app.close(); await db.close() })

const send = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, token?: string, payload?: object, lang = 'ru') =>
  app.inject({ method, url: `/api/v1${url}`, payload, headers: { 'accept-language': lang, ...(token ? { authorization: `Bearer ${token}` } : {}) } })
const signIn = async (role: Role) => {
  const res = await send('POST', '/auth/demo', undefined, { role })
  expect(res.statusCode, role).toBe(200)
  return res.json()
}

describe('sign-in', () => {
  it('accepts the right password and answers the wrong one in the language of the reader', async () => {
    const ok = await send('POST', '/auth/login', undefined, { email: 'Accountant@demo.jihc.kz', password: 'demo1234' })
    expect(ok.statusCode).toBe(200)
    expect(ok.json().user).toMatchObject({ role: 'accountant' })
    expect(ok.body).not.toContain('password')
    const no = await send('POST', '/auth/login', undefined, { email: 'nobody@demo.jihc.kz', password: 'x' }, 'kk')
    expect(no.statusCode).toBe(401)
    expect(no.json().error).toMatchObject({ code: 'INVALID_CREDENTIALS', message: 'Email немесе құпиясөз қате' })
  })
  it('stops guessing after ten wrong passwords', async () => {
    for (let i = 0; i < 10; i++) await send('POST', '/auth/login', undefined, { email: 'director@demo.jihc.kz', password: String(i) })
    expect((await send('POST', '/auth/login', undefined, { email: 'director@demo.jihc.kz', password: 'demo1234' })).statusCode).toBe(429)
  })
  it('ends the session on logout and shuts a blocked person out at once', async () => {
    const { accessToken } = await signIn('medic')
    expect((await send('GET', '/care/records', accessToken)).statusCode).toBe(200)
    await send('POST', '/auth/logout', accessToken)
    expect((await send('GET', '/care/records', accessToken)).statusCode).toBe(401)
    const s = await signIn('librarian')
    await db.sql.query("update users set status = 'blocked' where id = $1", [s.user.id])
    expect((await send('GET', '/library/books', s.accessToken)).statusCode).toBe(401)
  })
  it('keeps demo access off unless it is asked for', async () => {
    const closed = await buildApp({ db, key, origins: [], demoAccess: false })
    expect((await closed.inject({ method: 'POST', url: '/api/v1/auth/demo', payload: { role: 'admin' } })).statusCode).toBe(403)
    await closed.close()
  })
})

describe('requests', () => {
  it('opens nothing without a session', async () => {
    for (const r of Object.values(routes)) {
      const res = await send(r.method, r.path.replace(/:\w+/g, 'x'), undefined, r.method === 'GET' || r.method === 'DELETE' ? undefined : {})
      expect(res.statusCode, r.path).toBe(401)
    }
  })
  it('answers every list with a proper error or data, never with a crash', async () => {
    for (const role of ['student', 'parent', 'teacher', 'accountant', 'director', 'admin', 'applicant'] as Role[]) {
      const { accessToken } = await signIn(role)
      for (const r of Object.values(routes)) {
        if (r.method !== 'GET') continue
        const res = await send('GET', r.path.replace(/:\w+/g, 'x'), accessToken)
        expect(res.statusCode, `${role} ${r.path}: ${res.body.slice(0, 200)}`).toBeLessThan(500)
      }
    }
  })
  it('takes the record from the address, not from the body', async () => {
    const { accessToken } = await signIn('accountant')
    const { charges } = (await send('GET', `/payments/accounts/${DEMO_STUDENT}`, accessToken)).json()
    const res = await send('POST', '/payments/charges/none/cancel', accessToken, { id: charges[0].id, reason: 'Проверка' })
    expect(res.statusCode).toBe(404)
  })
  it('saves nothing when a part of the work fails', async () => {
    const { accessToken } = await signIn('accountant')
    const count = async () => (await db.sql.query('select count(*)::int as n from charges')).rows[0].n
    const before = await count()
    const res = await send('POST', '/payments/charges', accessToken, { studentIds: [DEMO_STUDENT, 'none'], kind: 'other', title: 'Проверка', amount: 100, dueDate: '2030-01-01' })
    expect(res.statusCode).toBe(404)
    expect(await count()).toBe(before)
  })
  it('takes the same payment sent twice at one moment only once', async () => {
    const { accessToken } = await signIn('accountant')
    const { charges } = (await send('GET', `/payments/accounts/${DEMO_STUDENT}`, accessToken)).json()
    const c = charges.find((x: { left: number }) => x.left > 0)
    const pay = () => send('POST', '/payments', accessToken, { chargeId: c.id, amount: c.left, method: 'cash', paidOn: '2026-01-10' })
    expect((await Promise.all([pay(), pay()])).map((r) => r.statusCode).sort()).toEqual([200, 409])
  })
})

describe('database', () => {
  it('stores personal data encrypted', async () => {
    const [s] = (await db.sql.query('select iin, phone, address from students limit 1')).rows
    expect(String(s.iin)).not.toMatch(/^\d{12}$/)
    const care = JSON.stringify((await db.sql.query('select body from care_records')).rows)
    expect(care).not.toContain('Демонстрационная')
  })
  it('never changes the audit log', async () => {
    await expect(db.sql.query('delete from audit')).rejects.toThrow('audit')
  })
})
