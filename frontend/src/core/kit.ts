import type { Role } from '@/types'
import { ApiError } from '@/core/errors'
import type { Ctx, GroupRow, NoticeCategory, StudentRow } from './db'

export type Msg = [ru: string, kz: string, en: string]
export const say = (ctx: Pick<Ctx, 'locale'>, m: Msg) => m[{ ru: 0, kz: 1, en: 2 }[ctx.locale]]

export function fail(ctx: Ctx, status: number, code: string, m: Msg): never {
  throw new ApiError(status, code, say(ctx, m))
}
export const forbid = (ctx: Ctx): never =>
  fail(ctx, 403, 'FORBIDDEN', ['Недостаточно прав для этого действия', 'Бұл әрекетке құқық жеткіліксіз', 'You do not have access to this'])
export const missing = (ctx: Ctx): never => fail(ctx, 404, 'NOT_FOUND', ['Запись не найдена', 'Жазба табылмады', 'Record not found'])
export const conflict = (ctx: Ctx, m: Msg): never => fail(ctx, 409, 'CONFLICT', m)
export const invalid = (ctx: Ctx, m: Msg): never => fail(ctx, 422, 'VALIDATION_ERROR', m)

export function only(ctx: Ctx, ...roles: Role[]) {
  if (!roles.includes(ctx.actor.role)) forbid(ctx)
}

/* Input comes from the network: every field is checked before use */
export function text(ctx: Ctx, v: unknown, label: Msg, { min = 1, max = 2000 } = {}): string {
  const s = typeof v === 'string' ? v.trim() : ''
  if (s.length < min || s.length > max) {
    invalid(ctx, [`Заполните поле «${label[0]}»`, `«${label[1]}» өрісін толтырыңыз`, `Fill in “${label[2]}”`])
  }
  return s
}
export const optional = (v: unknown, max = 2000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
export function money(ctx: Ctx, v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0 || v > 100_000_000) {
    invalid(ctx, ['Введите сумму целым числом больше нуля', 'Нөлден үлкен бүтін сома енгізіңіз', 'Enter a whole amount above zero'])
  }
  return v as number
}
export function whole(ctx: Ctx, v: unknown, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
    invalid(ctx, [`Нужно целое число от ${min} до ${max}`, `${min} мен ${max} арасындағы бүтін сан керек`, `Enter a whole number from ${min} to ${max}`])
  }
  return v as number
}
export function day(ctx: Ctx, v: unknown): string {
  const ok = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v
  if (!ok) invalid(ctx, ['Укажите дату', 'Күнін көрсетіңіз', 'Choose a date'])
  return v as string
}
export function time(ctx: Ctx, v: unknown): string {
  if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) invalid(ctx, ['Укажите время', 'Уақытын көрсетіңіз', 'Choose a time'])
  return v as string
}
export function oneOf<T extends string>(ctx: Ctx, v: unknown, all: readonly T[]): T {
  if (!all.includes(v as T)) invalid(ctx, ['Выберите значение из списка', 'Тізімнен таңдаңыз', 'Choose a value from the list'])
  return v as T
}

export const newId = () => crypto.randomUUID()
/** the college lives in one time zone; dates never depend on the server's */
export const today = (ctx: Ctx) => isoDay(ctx.now)
export const isoDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
/** the time on the college clock, 'HH:MM' */
export const clock = (d: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Almaty', hour: '2-digit', minute: '2-digit' }).format(d)
export const plusDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10)
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
export const mondayOf = (iso: string) => plusDays(iso, -((new Date(iso).getUTCDay() + 6) % 7))
export const short = (fullName: string) => {
  const [last, first] = fullName.split(' ')
  return first ? `${last} ${first[0]}.` : last
}

/** the full short name of a teacher, as the timetable writes it: Жумабеков Е.С. */
export const inTimetable = (u: { lastName: string; firstName: string; middleName?: string }) => `${u.lastName} ${u.firstName[0]}.${u.middleName ? `${u.middleName[0]}.` : ''}`
/** graduated groups stay in the database for the papers of their students */
export const activeGroups = async (ctx: Ctx): Promise<GroupRow[]> => (await ctx.db.list('groups')).filter((g) => !g.archivedYear)

export async function audit(ctx: Ctx, action: string, entity: string, entityId: string, details?: string) {
  await ctx.db.insert('audit', { id: newId(), at: ctx.now.toISOString(), actorId: ctx.actor.id, actorName: ctx.actor.name, action, entity, entityId, details })
}
export async function notify(ctx: Ctx, userIds: (string | undefined)[], category: NoticeCategory, title: string, body: string, link?: string) {
  for (const userId of new Set(userIds)) {
    if (userId && userId !== ctx.actor.id) {
      await ctx.db.insert('notices', { id: newId(), userId, category, title, text: body, link, createdAt: ctx.now.toISOString() })
    }
  }
}
export const staff = async (ctx: Ctx, ...roles: Role[]) => (await ctx.db.list('users', { role: roles, status: 'active' })).map((u) => u.id)
export const parentsOf = async (ctx: Ctx, studentId: string) => (await ctx.db.list('parentLinks', { studentId })).map((l) => l.parentId)
export const curatorOf = async (ctx: Ctx, s: StudentRow) => (await ctx.db.get('groups', s.groupId))?.curatorId
export async function tutorOf(ctx: Ctx, s: StudentRow) {
  const g = await ctx.db.get('groups', s.groupId)
  return s.gender === 'male' ? g?.tutorMaleId : g?.tutorFemaleId
}

export async function student(ctx: Ctx, id: unknown): Promise<StudentRow> {
  const s = typeof id === 'string' ? await ctx.db.get('students', id) : undefined
  return s ?? missing(ctx)
}
/** the student record of the signed-in student */
export async function self(ctx: Ctx): Promise<StudentRow> {
  only(ctx, 'student')
  const [s] = await ctx.db.list('students', { userId: ctx.actor.id })
  return s ?? missing(ctx)
}
/** a child of the signed-in parent; someone else's child is "not found", so ids reveal nothing */
export async function child(ctx: Ctx, id: unknown): Promise<StudentRow> {
  only(ctx, 'parent')
  const s = await student(ctx, id)
  if (!(await ctx.db.list('parentLinks', { parentId: ctx.actor.id, studentId: s.id })).length) missing(ctx)
  return s
}
/** the student themself, or the parent acting for a child */
export const selfOrChild = (ctx: Ctx, studentId?: unknown) => (ctx.actor.role === 'parent' ? child(ctx, studentId) : self(ctx))

/** groups the signed-in person is responsible for: a curator's own ones, a tutor's by the dormitory */
export async function myGroups(ctx: Ctx) {
  const all = await ctx.db.list('groups')
  if (ctx.actor.role === 'teacher') return all.filter((g) => g.curatorId === ctx.actor.id)
  if (ctx.actor.role === 'tutor') return all.filter((g) => (ctx.actor.gender === 'male' ? g.tutorMaleId : g.tutorFemaleId) === ctx.actor.id)
  return all
}
export async function curated(ctx: Ctx): Promise<StudentRow[]> {
  only(ctx, 'teacher')
  const ids = (await myGroups(ctx)).map((g) => g.id)
  if (!ids.length) forbid(ctx)
  return ctx.db.list('students', { groupId: ids })
}
export async function groupNames(ctx: Ctx) {
  return new Map((await ctx.db.list('groups')).map((g) => [g.id, g.name]))
}

/** Map.groupBy is missing in older phones */
export function groupBy<T>(list: T[], key: (v: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const v of list) out.set(key(v), [...(out.get(key(v)) ?? []), v])
  return out
}
