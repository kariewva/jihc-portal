/** Reports, users and rights, the audit log, catalogues, notices */
import type { Ctx, Dataset, NoticeCategory, Permission, ReportRow, UserRow } from '../db'
import type { Role } from '@/types'
import {
  activeGroups, audit, conflict, daysBetween, forbid, groupNames, invalid, missing, myGroups, newId, oneOf, only, short, text, today, whole,
} from '../kit'
import { noticeText } from '../noticeText'
import { accounts } from './payments'

/* ---------------- reports: everyone sees only their own groups ---------------- */
export const DATASETS = ['attendance', 'grades', 'payments', 'tickets', 'library'] as const satisfies Dataset[]
/** who may read a data set at all, whatever a saved report says */
const ACCESS: Record<Dataset, Role[]> = {
  attendance: ['teacher', 'tutor', 'deputy', 'director'], grades: ['teacher', 'deputy', 'director'], payments: ['accountant', 'director'], tickets: ['facilities', 'director'], library: ['librarian', 'director'],
}
const REPORTERS: Role[] = ['teacher', 'tutor', 'deputy', 'director', 'accountant', 'facilities', 'librarian']
export const datasetsFor = (role: Role) => DATASETS.filter((d) => ACCESS[d].includes(role))

export async function reports(ctx: Ctx) {
  only(ctx, ...REPORTERS)
  return (await ctx.db.list('reports')).filter((r) => ACCESS[r.dataset].includes(ctx.actor.role) && r.roles.includes(ctx.actor.role)).sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}
/** `min` means: hours missed, a grade below, a debt from, days in work, days overdue */
export async function runReport(ctx: Ctx, input: { dataset: Dataset; min: number | string; groupId?: string }) {
  const dataset = oneOf(ctx, input.dataset, DATASETS)
  only(ctx, ...ACCESS[dataset])
  const min = whole(ctx, Number(input.min), 0, 100_000_000)
  const mine = (await ((ctx.actor.role === 'deputy' || (ctx.actor.role === 'director' && ['grades','attendance'].includes(dataset))) ? activeGroups(ctx) : myGroups(ctx))).map((g) => g.id)
  const names = await groupNames(ctx)
  const students = (await ctx.db.list('students')).filter((s) => mine.includes(s.groupId) && (!input.groupId || s.groupId === input.groupId) && (ctx.actor.role !== 'tutor' || s.gender === ctx.actor.gender))
  const ids = new Map(students.map((s) => [s.id, s]))
  const now = today(ctx)
  let rows: { group: string; name: string; value: number; extra?: string }[]
  if (dataset === 'attendance') rows = students.filter((s) => 100 - s.attendanceRate >= min).map((s) => ({ group: names.get(s.groupId)!, name: s.fullName, value: 100 - s.attendanceRate }))
  else if (dataset === 'grades') rows = students.filter((s) => s.average < min).map((s) => ({ group: names.get(s.groupId)!, name: s.fullName, value: s.average }))
  else if (dataset === 'payments') rows = (await accounts(ctx)).filter((a) => ids.has(a.studentId) && a.debt > 0 && a.debt >= min).map((a) => ({ group: a.groupName, name: a.fullName, value: a.debt, extra: a.dueDate }))
  else if (dataset === 'tickets') {
    rows = (await ctx.db.list('tickets', { status: ['new', 'work', 'done'] })).map((t) => ({ group: t.room, name: t.title, value: daysBetween(t.createdAt.slice(0, 10), now), extra: t.assignee })).filter((t) => t.value >= min)
  } else {
    const books = new Map((await ctx.db.list('books')).map((b) => [b.id, b.title]))
    rows = (await ctx.db.list('loans')).filter((l) => !l.returnedOn && ids.has(l.studentId) && daysBetween(l.dueOn, now) >= Math.max(1, min))
      .map((l) => ({ group: names.get(ids.get(l.studentId)!.groupId)!, name: ids.get(l.studentId)!.fullName, value: daysBetween(l.dueOn, now), extra: books.get(l.bookId) }))
  }
  return { dataset, rows: rows.sort((a, b) => a.group.localeCompare(b.group, 'ru') || (dataset === 'grades' ? a.value - b.value : b.value - a.value)) }
}
export async function saveReport(ctx: Ctx, input: Pick<ReportRow, 'name' | 'dataset' | 'min' | 'groupId' | 'roles'>) {
  if (!['deputy', 'director'].includes(ctx.actor.role) && !ctx.actor.permissions.includes('reports')) forbid(ctx)
  const dataset = oneOf(ctx, input.dataset, DATASETS)
  only(ctx, ...ACCESS[dataset])
  const roles = (Array.isArray(input.roles) ? input.roles : []).filter((r) => ACCESS[dataset].includes(r))
  return ctx.db.insert('reports', { id: newId(), name: text(ctx, input.name, ['Название', 'Атауы', 'Name'], { max: 120 }), dataset, min: whole(ctx, input.min, 0, 100_000_000), groupId: input.groupId || undefined, roles: [...new Set([...roles, ctx.actor.role])], authorName: ctx.actor.name })
}
export async function dropReport(ctx: Ctx, { id }: { id: string }) {
  const r = (await ctx.db.get('reports', id)) ?? missing(ctx)
  if (r.authorName !== ctx.actor.name && ctx.actor.role !== 'director') forbid(ctx)
  await ctx.db.remove('reports', id)
  return { id }
}
/** an export of personal data leaves a trace */
export async function logExport(ctx: Ctx, input: { dataset: string; rows: number }) {
  only(ctx, ...REPORTERS)
  await audit(ctx, 'report.export', 'report', oneOf(ctx, input.dataset, [...DATASETS, 'journal', 'accounts'] as const), String(whole(ctx, input.rows, 0, 1_000_000)))
  return { ok: true }
}

/* ---------------- users and rights ---------------- */
export const ROLES = ['student', 'teacher', 'tutor', 'admin', 'parent', 'applicant', 'admission', 'office', 'facilities', 'accountant', 'psychologist', 'medic', 'librarian', 'director', 'deputy'] as const satisfies Role[]
export const PERMISSIONS = ['reports', 'books', 'certificate_templates', 'rooms'] as const satisfies Permission[]

export async function people(ctx: Ctx) {
  only(ctx, 'admin')
  const [users, groups, rooms, links, students] = await Promise.all([ctx.db.list('users'), ctx.db.list('groups'), ctx.db.list('rooms'), ctx.db.list('parentLinks'), ctx.db.list('students')])
  return users.map((u) => ({
    ...u,
    scopes: {
      curator: groups.filter((g) => g.curatorId === u.id).map((g) => g.name), tutor: groups.filter((g) => g.tutorMaleId === u.id || g.tutorFemaleId === u.id).map((g) => g.name),
      rooms: rooms.filter((r) => r.responsibleId === u.id || r.deputyId === u.id).map((r) => r.name),
      children: links.filter((l) => l.parentId === u.id).map((l) => students.find((s) => s.id === l.studentId)?.fullName ?? ''),
    },
  })).sort((a, b) => a.lastName.localeCompare(b.lastName, 'ru'))
}
export async function saveUser(ctx: Ctx, input: Pick<UserRow, 'firstName' | 'lastName' | 'email' | 'role' | 'status' | 'permissions' | 'position'> & { id?: string; curatorOf?: string[] }) {
  only(ctx, 'admin')
  const email = text(ctx, input.email, ['Почта', 'Пошта', 'Email'], { max: 200 }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid(ctx, ['Проверьте адрес почты', 'Пошта мекенжайын тексеріңіз', 'Check the email address'])
  if ((await ctx.db.list('users', { email })).some((u) => u.id !== input.id)) conflict(ctx, ['Этот адрес уже занят', 'Бұл мекенжай бос емес', 'This address is already used'])
  const row = {
    firstName: text(ctx, input.firstName, ['Имя', 'Аты', 'First name'], { max: 80 }), lastName: text(ctx, input.lastName, ['Фамилия', 'Тегі', 'Last name'], { max: 80 }), email, role: oneOf(ctx, input.role, ROLES),
    status: oneOf(ctx, input.status, ['active', 'invited', 'blocked'] as const), permissions: PERMISSIONS.filter((p) => input.permissions?.includes(p)), position: input.position?.trim() || undefined,
  }
  if (input.id === ctx.actor.id && (row.role !== 'admin' || row.status !== 'active')) conflict(ctx, ['Нельзя отключить или понизить самого себя', 'Өзіңізді өшіруге немесе төмендетуге болмайды', 'You cannot disable or demote yourself'])
  const was = input.id ? ((await ctx.db.get('users', input.id)) ?? missing(ctx)) : undefined
  const saved = was ? await ctx.db.update('users', was.id, row) : await ctx.db.insert('users', { id: newId(), ...row })
  if (Array.isArray(input.curatorOf)) {
    if (row.role !== 'teacher' && input.curatorOf.length) invalid(ctx, ['Куратором может быть только преподаватель', 'Куратор тек оқытушы бола алады', 'Only a teacher can be a curator'])
    for (const g of await ctx.db.list('groups')) {
      const want = input.curatorOf.includes(g.id)
      if (want && g.curatorId !== saved.id) await ctx.db.update('groups', g.id, { curatorId: saved.id, curator: short(`${saved.lastName} ${saved.firstName}`) })
      if (!want && g.curatorId === saved.id) await ctx.db.update('groups', g.id, { curatorId: undefined, curator: undefined })
    }
  }
  const changed = was ? (['role', 'status'] as const).filter((k) => was[k] !== row[k]).map((k) => `${k}: ${was[k]} → ${row[k]}`) : ['new']
  await audit(ctx, 'user.save', 'user', saved.id, [`${saved.lastName} ${saved.firstName}`, ...changed, row.permissions.join(', ')].filter(Boolean).join('; '))
  return saved
}
/** without the letters and digits that are easy to mix up when a password is read aloud */
const PLAIN = 'abcdefghjkmnpqrstuvwxyz23456789'
const temporaryPassword = () => [...crypto.getRandomValues(new Uint8Array(12))].map((n, i) => (i && i % 4 === 0 ? '-' : '') + PLAIN[n % PLAIN.length]).join('')

/** Gives a person a temporary password. It is returned once and never written to the log; the browser demo has no passwords to change. */
export async function resetPassword(ctx: Ctx, { id }: { id: string }) {
  only(ctx, 'admin')
  const user = (await ctx.db.get('users', id)) ?? missing(ctx)
  if (user.id === ctx.actor.id) conflict(ctx, ['Свой пароль меняют в настройках', 'Өз құпиясөзіңізді баптауларда өзгертіңіз', 'Change your own password in the settings'])
  if (user.status === 'blocked') conflict(ctx, ['Сначала откройте доступ этому аккаунту', 'Алдымен осы аккаунтқа қолжетімділік беріңіз', 'Unblock this account first'])
  const password = temporaryPassword()
  await ctx.setPassword?.(user.id, password)
  await audit(ctx, 'user.password', 'user', user.id, `${user.lastName} ${user.firstName}`)
  return { password }
}
export async function auditLog(ctx: Ctx) {
  only(ctx, 'admin', 'director')
  return (await ctx.db.list('audit')).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 300)
}

/* ---------------- catalogues ---------------- */
export interface ScaleBand { min: number; letter: string; five: number; gpa: number }
export interface Catalogs { scale: ScaleBand[]; controls: { name: string; weight: number }[] }
export const DEFAULT_CATALOGS: Catalogs = {
  scale: [
    { min: 95, letter: 'A', five: 5, gpa: 4 }, { min: 90, letter: 'A-', five: 5, gpa: 3.67 }, { min: 85, letter: 'B+', five: 4, gpa: 3.33 }, { min: 80, letter: 'B', five: 4, gpa: 3 }, { min: 75, letter: 'B-', five: 4, gpa: 2.67 },
    { min: 70, letter: 'C+', five: 4, gpa: 2.33 }, { min: 65, letter: 'C', five: 3, gpa: 2 }, { min: 60, letter: 'C-', five: 3, gpa: 1.67 }, { min: 55, letter: 'D+', five: 3, gpa: 1.33 }, { min: 50, letter: 'D', five: 3, gpa: 1 }, { min: 0, letter: 'F', five: 2, gpa: 0 },
  ],
  controls: [{ name: 'Текущая', weight: 1 }, { name: 'Рубежный контроль', weight: 2 }, { name: 'Экзамен', weight: 3 }, { name: 'Зачёт', weight: 2 }],
}
export async function catalogs(ctx: Ctx): Promise<Catalogs> {
  return ((await ctx.db.get('settings', 'catalogs'))?.value as Catalogs | undefined) ?? DEFAULT_CATALOGS
}
export async function saveCatalogs(ctx: Ctx, input: Catalogs): Promise<Catalogs> {
  only(ctx, 'admin', 'office')
  const scale = (Array.isArray(input.scale) ? input.scale : []).map((b) => ({ min: whole(ctx, b.min, 0, 100), letter: text(ctx, b.letter, ['Буква', 'Әріп', 'Letter'], { max: 3 }), five: whole(ctx, b.five, 2, 5), gpa: Number(b.gpa) })).sort((a, b) => b.min - a.min)
  if (!scale.length || scale.at(-1)!.min !== 0 || new Set(scale.map((b) => b.min)).size !== scale.length || scale.some((b) => !(b.gpa >= 0 && b.gpa <= 4))) {
    invalid(ctx, ['Шкала должна начинаться с нуля, без повторов, GPA от 0 до 4', 'Шкала нөлден басталуы, қайталанбауы керек, GPA 0–4', 'The scale has to start at zero, without repeats, GPA 0 to 4'])
  }
  const controls = (Array.isArray(input.controls) ? input.controls : []).map((c) => ({ name: text(ctx, c.name, ['Тип контроля', 'Бақылау түрі', 'Control type'], { max: 60 }), weight: whole(ctx, c.weight, 1, 10) }))
  if (!controls.length) invalid(ctx, ['Нужен хотя бы один тип контроля', 'Кемінде бір бақылау түрі керек', 'At least one control type is needed'])
  const value: Catalogs = { scale, controls }
  if (await ctx.db.get('settings', 'catalogs')) await ctx.db.update('settings', 'catalogs', { value })
  else await ctx.db.insert('settings', { id: 'catalogs', value })
  await audit(ctx, 'catalogs.save', 'settings', 'catalogs')
  return value
}

/* ---------------- notices ---------------- */
export const NOTICE_CATEGORIES = ['schedule', 'requests', 'payments', 'study'] as const satisfies NoticeCategory[]
export async function notices(ctx: Ctx) {
  return (await ctx.db.list('notices', { userId: ctx.actor.id })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100).map((n) => noticeText(n, ctx.locale))
}
export async function readNotices(ctx: Ctx, { ids }: { ids?: string[] }) {
  for (const n of await ctx.db.list('notices', { userId: ctx.actor.id })) if (!n.readAt && (!ids || ids.includes(n.id))) await ctx.db.update('notices', n.id, { readAt: ctx.now.toISOString() })
  return { ok: true }
}
/** names and groups for pickers; only staff who work with every student */
export async function studentPicker(ctx: Ctx) {
  only(ctx, 'accountant', 'librarian', 'psychologist', 'medic', 'office')
  const names = await groupNames(ctx)
  return (await ctx.db.list('students')).map((s) => ({ id: s.id, fullName: s.fullName, groupId: s.groupId, groupName: names.get(s.groupId) ?? '', funding: s.funding, dorm: !!s.dormRoom })).sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
}
export async function groupPicker(ctx: Ctx) {
  only(ctx, ...ROLES.filter((r) => r !== 'student' && r !== 'parent' && r !== 'applicant'))
  return (await activeGroups(ctx)).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
}

