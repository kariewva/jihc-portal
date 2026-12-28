import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { Actor, Store, UserRow } from '@/core/db'
import type { Session, User } from '@/types'
import type { Sql } from './pgStore.ts'

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}.${(await derive(password, salt, 64)).toString('base64')}`
}
async function samePassword(password: string, stored: string) {
  const [salt, hash] = stored.split('.').map((s) => Buffer.from(s, 'base64'))
  return timingSafeEqual(await derive(password, salt, 64), hash)
}
/** takes the same time when the address is unknown, so an answer does not tell who has an account */
const NOBODY = await hashPassword(randomBytes(16).toString('hex'))

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

/** a temporary password opens the portal only to choose a new one; every other session of the person ends */
export async function setPassword(sql: Sql, userId: string, password: string, { temporary = false, keep = '' } = {}) {
  await sql.query('insert into credentials (user_id, password_hash, temporary) values ($1, $2, $3) on conflict (user_id) do update set password_hash = excluded.password_hash, temporary = excluded.temporary', [userId, await hashPassword(password), temporary])
  await sql.query('delete from sessions where user_id = $1 and token_hash <> $2', [userId, keep && tokenHash(keep)])
}
export async function isPassword(sql: Sql, userId: string, password: string) {
  const { rows } = await sql.query('select password_hash from credentials where user_id = $1', [userId])
  return samePassword(password, String(rows[0]?.password_hash ?? NOBODY))
}
async function isTemporary(sql: Sql, userId: string) {
  return !!(await sql.query('select 1 from credentials where user_id = $1 and temporary', [userId])).rows.length
}
export async function checkPassword(sql: Sql, store: Store, email: string, password: string): Promise<UserRow | undefined> {
  const [user] = await store.list('users', { email: email.trim().toLowerCase() })
  const { rows } = user ? await sql.query('select password_hash from credentials where user_id = $1', [user.id]) : { rows: [] }
  const ok = await samePassword(password, String(rows[0]?.password_hash ?? NOBODY))
  return ok && rows.length && user.status !== 'blocked' ? user : undefined
}

export async function sessionUserOf(store: Store, u: UserRow): Promise<User> {
  const [student] = u.role === 'student' ? await store.list('students', { userId: u.id }) : []
  const group = student && (await store.get('groups', student.groupId))
  const curated = u.role === 'teacher' ? (await store.list('groups', { curatorId: u.id })).map((g) => g.id) : []
  const { status: _s, permissions: _p, ...user } = u
  return { ...user, ...(group ? { groupId: group.id, groupName: group.name } : {}), ...(curated.length ? { curatorOf: curated } : {}) } as User
}
export async function openSession(sql: Sql, store: Store, u: UserRow, isDemo: boolean, remember: boolean): Promise<Session> {
  const accessToken = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + (remember && !isDemo ? 14 * 24 : 10) * 3600000).toISOString()
  await sql.query('delete from sessions where expires_at < now()')
  await sql.query('insert into sessions (token_hash, user_id, is_demo, expires_at) values ($1, $2, $3, $4)', [tokenHash(accessToken), u.id, isDemo, expiresAt])
  if (u.status === 'invited') await store.update('users', u.id, { status: 'active' })
  return { accessToken, expiresAt, user: await sessionUserOf(store, u), isDemo, ...(!isDemo && (await isTemporary(sql, u.id)) ? { mustChangePassword: true } : {}) }
}
export async function actorOf(sql: Sql, store: Store, token: string | undefined): Promise<{ actor: Actor; mustChange: boolean } | undefined> {
  if (!token) return undefined
  const { rows } = await sql.query('select user_id, is_demo from sessions where token_hash = $1 and expires_at > now()', [tokenHash(token)])
  const u = rows[0] && (await store.get('users', String(rows[0].user_id)))
  // a blocked person loses access at once, not when the session ends
  if (!u || u.status === 'blocked') return undefined
  return { actor: { id: u.id, role: u.role, name: `${u.lastName} ${u.firstName[0]}.`, gender: u.gender, permissions: u.permissions }, mustChange: !rows[0].is_demo && (await isTemporary(sql, u.id)) }
}
export const closeSession = (sql: Sql, token: string) => sql.query('delete from sessions where token_hash = $1', [tokenHash(token)])

/** ten wrong passwords in a quarter of an hour, then a pause */
export function attempts(limit = 10, windowMs = 15 * 60000) {
  const seen = new Map<string, number[]>()
  return {
    blocked(key: string) {
      const list = (seen.get(key) ?? []).filter((t) => t > Date.now() - windowMs)
      if (list.length) seen.set(key, list)
      else seen.delete(key)
      return list.length >= limit
    },
    add(key: string) { seen.set(key, [...(seen.get(key) ?? []), Date.now()]) },
    clear(key: string) { seen.delete(key) },
  }
}
