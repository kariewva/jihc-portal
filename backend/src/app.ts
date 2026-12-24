import cors from '@fastify/cors'
import Fastify, { type FastifyRequest } from 'fastify'
import type { Actor, Ctx, Store } from '@/core/db'
import { ApiError } from '@/core/errors'
import { isoDay, newId, say, type Msg } from '@/core/kit'
import { routes } from '@/core/routes'
import type { Locale, Role } from '@/types'
import { actorOf, attempts, checkPassword, closeSession, openSession } from './auth.ts'
import type { Database } from './database.ts'
import { pgStore, type Sql } from './pgStore.ts'

export interface AppOptions { db: Database; key: Buffer; origins: string[]; demoAccess: boolean; now?: () => Date; log?: boolean }

const UNAUTHORIZED: Msg = ['Войдите в портал', 'Порталға кіріңіз', 'Sign in first']
const localeOf = (req: FastifyRequest): Locale => {
  const l = String(req.headers['accept-language'] ?? '').slice(0, 2)
  return l === 'kk' || l === 'kz' ? 'kz' : l === 'en' ? 'en' : 'ru'
}
const tokenOf = (req: FastifyRequest) => req.headers.authorization?.match(/^Bearer (\S+)$/)?.[1]
const body = (req: FastifyRequest) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? (req.body as Record<string, unknown>) : {})

export async function buildApp({ db, key, origins, demoAccess, now = () => new Date(), log = false }: AppOptions) {
  // personal data stays out of the log: only the method, the path and the result are written
  const app = Fastify({ bodyLimit: 6 * 1024 * 1024, logger: log ? { serializers: { req: (r) => ({ method: r.method, path: r.url?.split('?')[0] }) } } : false })
  await app.register(cors, { origin: origins, methods: ['GET', 'POST', 'PUT', 'DELETE'] })

  app.setErrorHandler((e: Error & { statusCode?: number; code?: string }, req, reply) => {
    const locale = localeOf(req)
    if (e instanceof ApiError) return reply.code(e.status).send({ error: { code: e.code, message: e.message, details: e.details } })
    // a limit of the database caught what two people did at the same moment
    if (e.code === '23505' || e.code === '40001') return reply.code(409).send({ error: { code: 'CONFLICT', message: say({ locale }, ['Запись уже изменилась, обновите страницу', 'Жазба өзгерген, бетті жаңартыңыз', 'The record has changed, reload the page']) } })
    if (e.statusCode && e.statusCode < 500) return reply.code(e.statusCode).send({ error: { code: 'BAD_REQUEST', message: say({ locale }, ['Запрос не читается', 'Сұрау оқылмайды', 'The request cannot be read']) } })
    req.log.error(e)
    return reply.code(500).send({ error: { code: 'INTERNAL', message: say({ locale }, ['Ошибка сервера', 'Сервер қатесі', 'Server error']) } })
  })
  app.setNotFoundHandler((req, reply) => reply.code(404).send({ error: { code: 'NOT_FOUND', message: say({ locale: localeOf(req) }, ['Такого адреса нет', 'Мұндай мекенжай жоқ', 'No such address']) } }))

  const work = <T>(run: (sql: Sql, store: Store) => Promise<T>) => db.transaction((sql) => run(sql, pgStore(sql, key)))
  // who opened the portal on which day, for the administrator's chart; one record a day for each person
  let seenDay = ''
  const seen = new Set<string>()
  const visit = async (userId: string) => {
    const date = isoDay(now())
    if (date !== seenDay) seen.clear()
    seenDay = date
    if (seen.has(userId)) return
    seen.add(userId)
    await db.sql.query('insert into visits (id, user_id, date) values ($1, $2, $3) on conflict do nothing', [newId(), userId, date])
  }
  const signedIn = async <T>(req: FastifyRequest, run: (ctx: Ctx) => Promise<T>) => {
    let userId = ''
    const result = await inside(req, (ctx) => { userId = ctx.actor.id; return run(ctx) })
    await visit(userId)
    return result
  }
  const inside = <T>(req: FastifyRequest, run: (ctx: Ctx) => Promise<T>) =>
    work(async (sql, store) => {
      const locale = localeOf(req)
      const actor: Actor | undefined = await actorOf(sql, store, tokenOf(req))
      if (!actor) throw new ApiError(401, 'UNAUTHORIZED', say({ locale }, UNAUTHORIZED))
      return run({ db: store, actor, now: now(), locale })
    })

  await app.register(
    async (api) => {
      api.get('/health', async () => ({ ok: true }))

      const wrong = attempts()
      api.post('/auth/login', async (req) => {
        const locale = localeOf(req)
        const { email, password, remember } = body(req)
        const id = `${req.ip}|${String(email).toLowerCase()}`
        if (wrong.blocked(id)) throw new ApiError(429, 'RATE_LIMITED', say({ locale }, ['Слишком много попыток, подождите 15 минут', 'Әрекет тым көп, 15 минут күтіңіз', 'Too many attempts, wait 15 minutes']))
        const session = await work(async (sql, store) => {
          const user = typeof email === 'string' && typeof password === 'string' && password.length <= 200 ? await checkPassword(sql, store, email, password) : undefined
          return user && openSession(sql, store, user, false, remember === true)
        })
        if (!session) {
          wrong.add(id)
          throw new ApiError(401, 'INVALID_CREDENTIALS', say({ locale }, ['Неверный email или пароль', 'Email немесе құпиясөз қате', 'Wrong email or password']))
        }
        wrong.clear(id)
        return session
      })
      api.post('/auth/demo', async (req) => {
        const locale = localeOf(req)
        if (!demoAccess) throw new ApiError(403, 'FORBIDDEN', say({ locale }, ['Демо-вход отключён', 'Демо кіру өшірілген', 'Demo access is off']))
        const { role, gender } = body(req)
        return work(async (sql, store) => {
          const all = (await store.list('users', { role: role as Role, status: 'active' })).filter((u) => u.email.endsWith('@demo.jihc.kz'))
          const user = all.find((u) => !gender || u.gender === gender) ?? all[0]
          if (!user) throw new ApiError(404, 'NOT_FOUND', say({ locale }, ['Демо-аккаунта нет', 'Демо-аккаунт жоқ', 'There is no demo account']))
          return openSession(sql, store, user, true, false)
        })
      })
      api.post('/auth/logout', async (req, reply) => {
        const token = tokenOf(req)
        if (token) await closeSession(db.sql, token)
        return reply.code(204).send()
      })
      // letters are not connected yet: the administrator gives a new password (npm run password)
      api.post('/auth/password/forgot', async (_req, reply) => reply.code(204).send())

      for (const { method, path, run } of Object.values(routes)) {
        api.route({
          method,
          url: path,
          handler: async (req, reply) => {
            // the address decides which record it is, whatever the body says
            const input = { ...(req.query as object), ...body(req), ...(req.params as object) }
            const result = await signedIn(req, (ctx) => (run as (c: Ctx, i: unknown) => Promise<unknown>)(ctx, input))
            return result === undefined ? reply.code(204).send() : reply.send(JSON.stringify(result))
          },
        })
      }
    },
    { prefix: '/api/v1' },
  )
  app.addHook('onSend', async (req, reply) => {
    if (req.url.startsWith('/api/')) reply.header('content-type', 'application/json; charset=utf-8').header('cache-control', 'no-store').header('x-content-type-options', 'nosniff')
  })
  return app
}
