/** What a student asks for and who answers: leaves, excuses, appeals, repairs, certificates, files */
import type { AppealRow, CertKind, CertificateRow, Ctx, ExcuseRow, FileRow, LeaveRow, StudentRow, TicketRow, TicketStatus } from '../db'
import type { Locale } from '@/types'
import {
  child, conflict, curated, curatorOf, day, daysBetween, groupNames, invalid, missing, myGroups, newId, notify, oneOf, only, optional, parentsOf, self, selfOrChild, short, staff, student, text, today, tutorOf, whole,
} from '../kit'
import { excuseDays } from './study'

const reasonLabel = ['Причина', 'Себебі', 'Reason'] as [string, string, string]
type Named<T> = T & { fullName: string; groupName: string }

async function named<T extends { studentId: string }>(ctx: Ctx, rows: T[]): Promise<Named<T>[]> {
  const ids = [...new Set(rows.map((r) => r.studentId))]
  const [students, names] = await Promise.all([ids.length ? ctx.db.list('students', { id: ids }) : [], groupNames(ctx)])
  const by = new Map(students.map((s) => [s.id, s]))
  return rows.map((r) => ({ ...r, fullName: by.get(r.studentId)?.fullName ?? '', groupName: names.get(by.get(r.studentId)?.groupId ?? '') ?? '' }))
}
function range(ctx: Ctx, from: unknown, to: unknown, longest: number) {
  const a = day(ctx, from)
  const b = day(ctx, to)
  if (b < a || daysBetween(a, b) > longest) {
    invalid(ctx, [`Проверьте даты: период до ${longest} дней`, `Күндерді тексеріңіз: ${longest} күнге дейін`, `Check the dates: up to ${longest} days`])
  }
  return { from: a, to: b }
}

/* ---------------- files ---------------- */
const MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const
const MAX_FILE = 3 * 1024 * 1024

export async function upload(ctx: Ctx, input: { name: string; mime: string; data: string }): Promise<{ id: string; name: string }> {
  const name = text(ctx, input.name, ['Файл', 'Файл', 'File'], { max: 200 })
  const mime = oneOf(ctx, input.mime, MIMES)
  if (typeof input.data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(input.data)) invalid(ctx, ['Файл не читается', 'Файл оқылмайды', 'The file cannot be read'])
  if (input.data.length * 0.75 > MAX_FILE) invalid(ctx, ['Файл больше 3 МБ', 'Файл 3 МБ-тан үлкен', 'The file is larger than 3 MB'])
  const f = await ctx.db.insert('files', { id: newId(), ownerId: ctx.actor.id, name, mime, data: input.data, createdAt: ctx.now.toISOString() })
  return { id: f.id, name }
}
export async function ownFile(ctx: Ctx, id: unknown): Promise<string | undefined> {
  if (!id) return undefined
  const f = await ctx.db.get('files', String(id))
  if (!f || f.ownerId !== ctx.actor.id) missing(ctx)
  return f!.id
}
/** the author, or the person who has to decide on the record the file belongs to */
export async function file(ctx: Ctx, { id }: { id: string }): Promise<FileRow> {
  const f = (await ctx.db.get('files', id)) ?? missing(ctx)
  if (f.ownerId === ctx.actor.id) return f
  if (ctx.actor.role === 'admission' && (await ctx.db.list('applications')).some((a) => a.status !== 'draft' && Object.values(a.documents).some((d) => d.fileId === id))) return f
  const [excuse] = await ctx.db.list('excuses', { fileId: id })
  if (excuse && ctx.actor.role === 'teacher' && (await curatorOf(ctx, await student(ctx, excuse.studentId))) === ctx.actor.id) return f
  const [answer] = await ctx.db.list('homeworkAnswers', { fileId: id })
  if (answer?.submittedAt && ctx.actor.role === 'teacher' && (await ctx.db.get('homework', answer.homeworkId))?.teacherId === ctx.actor.id) return f
  // a photo of JIHC Life is open to those who may read its post
  const post = (await ctx.db.list('lifePosts')).find((p) => [p.cover, ...(p.gallery ?? [])].includes(`file:${id}`))
  if (post && ((post.channel ?? 'campus') === 'campus' || ['student', 'tutor', 'admin'].includes(ctx.actor.role))) return f
  return missing(ctx)
}

/* ---------------- going home from the dormitory: student → parent → tutor ---------------- */
export async function leaves(ctx: Ctx, { studentId }: { studentId?: string }) {
  let ids: string[]
  if (ctx.actor.role === 'tutor') ids = (await residents(ctx)).map((s) => s.id)
  else ids = [(await selfOrChild(ctx, studentId)).id]
  const rows = ids.length ? await ctx.db.list('leaves', { studentId: ids }) : []
  return named(ctx, rows.sort((a, b) => b.from.localeCompare(a.from)))
}
export async function askLeave(ctx: Ctx, input: { from: string; to: string; reason: string }) {
  const s = await self(ctx)
  if (!s.dormRoom) conflict(ctx, ['Отпуск нужен только проживающим в общежитии', 'Демалыс тек жатақханада тұратындарға керек', 'Only dormitory residents need a leave'])
  const p = range(ctx, input.from, input.to, 30)
  if (p.from < today(ctx)) invalid(ctx, ['Дата уже прошла', 'Күні өтіп кеткен', 'The date has passed'])
  const clash = (await ctx.db.list('leaves', { studentId: s.id })).some((l) => l.consent !== 'no' && l.decision !== 'no' && !l.returnedAt && l.from <= p.to && l.to >= p.from)
  if (clash) conflict(ctx, ['На эти дни отпуск уже запрошен', 'Бұл күндерге демалыс сұралған', 'A leave for these days is already requested'])
  const l = await ctx.db.insert('leaves', { id: newId(), studentId: s.id, ...p, reason: text(ctx, input.reason, reasonLabel, { max: 250 }), consent: 'pending', decision: 'pending', createdAt: ctx.now.toISOString() })
  await notify(ctx, await parentsOf(ctx, s.id), 'requests', 'Отпуск домой', `${short(s.fullName)} просит отпустить домой ${p.from} – ${p.to}`, '/app/family')
  return l
}
const leaveOf = async (ctx: Ctx, id: unknown): Promise<LeaveRow> => (await ctx.db.get('leaves', String(id))) ?? missing(ctx)
export async function consentLeave(ctx: Ctx, { id, ok }: { id: string; ok: boolean }) {
  only(ctx, 'parent')
  const l = await leaveOf(ctx, id)
  const s = await child(ctx, l.studentId)
  if (l.consent !== 'pending' || l.decision !== 'pending') conflict(ctx, ['Ответ уже дан', 'Жауап берілген', 'Already answered'])
  await notify(ctx, [s.userId], 'requests', 'Отпуск домой', ok ? `Родитель отпускает: ${short(s.fullName)}` : 'Родитель не дал согласия', '/app/requests')
  if (ok) await notify(ctx, [await tutorOf(ctx, s)], 'requests', 'Отпуск домой', ok ? `Родитель отпускает: ${short(s.fullName)}` : 'Родитель не дал согласия', '/app/dorm')
  return ctx.db.update('leaves', l.id, { consent: ok ? 'yes' : 'no' })
}
export async function decideLeave(ctx: Ctx, { id, ok }: { id: string; ok: boolean }) {
  const l = await leaveOf(ctx, id)
  const s = await resident(ctx, l.studentId)
  if (l.decision !== 'pending') conflict(ctx, ['Решение уже принято', 'Шешім қабылданған', 'Already decided'])
  if (ok && l.consent !== 'yes') conflict(ctx, ['Сначала нужно согласие родителя', 'Алдымен ата-ананың келісімі керек', 'A parent has to agree first'])
  await notify(ctx, [s.userId], 'requests', 'Отпуск домой', ok ? 'Воспитатель отпустил домой' : 'Воспитатель отказал в отпуске', '/app/requests')
  await notify(ctx, await parentsOf(ctx, s.id), 'requests', 'Отпуск домой', ok ? 'Воспитатель отпустил домой' : 'Воспитатель отказал в отпуске', '/app/family')
  return ctx.db.update('leaves', l.id, ok ? { decision: 'yes', leftAt: ctx.now.toISOString() } : { decision: 'no' })
}
export async function returned(ctx: Ctx, { id }: { id: string }) {
  const l = await leaveOf(ctx, id)
  await resident(ctx, l.studentId)
  if (l.decision !== 'yes' || l.returnedAt) conflict(ctx, ['Отметить возвращение нельзя', 'Оралуын белгілеуге болмайды', 'The return cannot be marked'])
  return ctx.db.update('leaves', l.id, { returnedAt: ctx.now.toISOString() })
}

/** residents of the tutor's dormitory, only from the tutor's groups */
export async function residents(ctx: Ctx): Promise<StudentRow[]> {
  only(ctx, 'tutor')
  return (await tutorStudents(ctx)).filter((s) => s.dormRoom)
}
async function tutorStudents(ctx: Ctx): Promise<StudentRow[]> {
  only(ctx, 'tutor')
  if (!ctx.actor.gender) return []
  const ids = (await myGroups(ctx)).map(g => g.id)
  return ids.length ? ctx.db.list('students', { groupId: ids, gender: ctx.actor.gender }) : []
}
async function resident(ctx: Ctx, studentId: string) {
  return (await residents(ctx)).find((s) => s.id === studentId) ?? missing(ctx)
}
export async function dormDay(ctx: Ctx, input: { day?: string }) {
  const list = await residents(ctx)
  const date = input.day ? day(ctx, input.day) : today(ctx)
  const ids = list.map((s) => s.id)
  const [marks, away, names] = await Promise.all([
    ctx.db.list('presence', { day: date }), ids.length ? ctx.db.list('leaves', { studentId: ids, decision: 'yes' }) : [], groupNames(ctx),
  ])
  return list
    .map((s) => {
      const m = marks.find((x) => x.studentId === s.id)
      const l = away.find((x) => x.studentId === s.id && x.from <= date && x.to >= date && !x.returnedAt)
      return { studentId: s.id, fullName: s.fullName, groupName: names.get(s.groupId) ?? '', room: s.dormRoom!, status: m?.status ?? null, reason: m?.reason, awayUntil: l?.to }
    })
    .sort((a, b) => a.room.localeCompare(b.room, 'ru', { numeric: true }) || a.fullName.localeCompare(b.fullName, 'ru'))
}
export async function markDorm(ctx: Ctx, input: { day: string; marks: { studentId: string; status: 'present' | 'absent'; reason?: string }[] }) {
  const ids = new Set((await residents(ctx)).map((s) => s.id))
  const date = day(ctx, input.day)
  if (date > today(ctx)) invalid(ctx, ['Нельзя отмечать будущий день', 'Болашақ күнді белгілеуге болмайды', 'A future day cannot be marked'])
  if (!Array.isArray(input.marks) || input.marks.some((m) => !ids.has(m?.studentId))) missing(ctx)
  const old = await ctx.db.list('presence', { day: date })
  for (const m of input.marks) {
    const row = { status: oneOf(ctx, m.status, ['present', 'absent'] as const), reason: m.status === 'absent' ? optional(m.reason, 160) : undefined, markedBy: ctx.actor.name }
    const was = old.find((o) => o.studentId === m.studentId)
    if (was) await ctx.db.update('presence', was.id, row)
    else await ctx.db.insert('presence', { id: newId(), studentId: m.studentId, day: date, ...row })
  }
  return { saved: input.marks.length }
}

/* ---------------- reasons for absences ---------------- */
export async function excuses(ctx: Ctx, { studentId }: { studentId?: string }) {
  const ids = ctx.actor.role === 'teacher' ? (await curated(ctx)).map((s) => s.id) : [(await selfOrChild(ctx, studentId)).id]
  return named(ctx, (await ctx.db.list('excuses', { studentId: ids })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
}
export async function sendExcuse(ctx: Ctx, input: { studentId?: string; from: string; to: string; reason: string; fileId?: string }): Promise<ExcuseRow> {
  const s = await selfOrChild(ctx, input.studentId)
  const row = await ctx.db.insert('excuses', {
    id: newId(), studentId: s.id, ...range(ctx, input.from, input.to, 60), reason: text(ctx, input.reason, reasonLabel, { min: 3, max: 500 }),
    fileId: await ownFile(ctx, input.fileId), status: 'pending', authorId: ctx.actor.id, createdAt: ctx.now.toISOString(),
  })
  await notify(ctx, [await curatorOf(ctx, s)], 'requests', 'Причина пропуска', `${short(s.fullName)}: ${row.from} – ${row.to}`, '/app/curator')
  return row
}
export async function decideExcuse(ctx: Ctx, { id, ok }: { id: string; ok: boolean }) {
  const e = (await ctx.db.get('excuses', id)) ?? missing(ctx)
  const s = (await curated(ctx)).find((x) => x.id === e.studentId) ?? missing(ctx)
  if (e.status !== 'pending') conflict(ctx, ['Решение уже принято', 'Шешім қабылданған', 'Already decided'])
  await notify(ctx, [s.userId], 'study', 'Причина пропуска', ok ? 'Куратор принял причину как уважительную' : 'Куратор не принял причину', '/app/requests')
  await notify(ctx, await parentsOf(ctx, s.id), 'study', 'Причина пропуска', ok ? 'Куратор принял причину как уважительную' : 'Куратор не принял причину', '/app/family')
  if (ok) await excuseDays(ctx, s.id, e.from, e.to)
  return ctx.db.update('excuses', id, { status: ok ? 'accepted' : 'rejected' })
}

/* ---------------- appeals: academic to the curator, dormitory to the assigned tutor ---------------- */
export async function appeals(ctx: Ctx) {
  const role = ctx.actor.role
  const ids = role === 'teacher' ? (await curated(ctx)).map(s => s.id) : role === 'tutor' ? (await tutorStudents(ctx)).map(s => s.id) : [(await self(ctx)).id]
  const rows = ids.length ? (await ctx.db.list('appeals', { studentId: ids })).filter(a => role === 'teacher' ? a.topic !== 'dorm' : role === 'tutor' ? a.topic === 'dorm' : true) : []
  const tickets = new Map((await ctx.db.list('tickets')).map((t) => [t.id, t.status]))
  return (await named(ctx, rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))).map((a) => ({ ...a, ticketStatus: a.ticketId ? tickets.get(a.ticketId) : undefined }))
}
export async function sendAppeal(ctx: Ctx, input: Pick<AppealRow, 'topic' | 'room' | 'body'>) {
  const s = await self(ctx)
  const topic = oneOf(ctx, input.topic, ['repair', 'study', 'other', 'dorm'] as const)
  const recipient = topic === 'dorm' ? await tutorOf(ctx, s) : await curatorOf(ctx, s)
  if (topic === 'dorm' && !recipient) invalid(ctx, ['Тьютор пока не назначен', 'Тьютор әлі тағайындалмаған', 'No tutor has been assigned yet'])
  const a = await ctx.db.insert('appeals', {
    id: newId(), studentId: s.id, topic, room: optional(input.room, 40),
    body: text(ctx, input.body, ['Что случилось', 'Не болды', 'What happened'], { min: 5 }), status: 'new', createdAt: ctx.now.toISOString(),
  })
  await notify(ctx, [recipient], 'requests', 'Новое обращение', `${short(s.fullName)}: ${a.body.slice(0, 80)}`, topic === 'dorm' ? '/app/tutor' : '/app/curator')
  return a
}
async function assignedAppeal(ctx: Ctx, id: string) {
  const a = (await ctx.db.get('appeals', id)) ?? missing(ctx)
  const isTutor = ctx.actor.role === 'tutor'
  if ((a.topic === 'dorm') !== isTutor) missing(ctx)
  const s = (isTutor ? await tutorStudents(ctx) : await curated(ctx)).find(x => x.id === a.studentId) ?? missing(ctx)
  if (a.status !== 'new') conflict(ctx, ['На обращение уже ответили', 'Өтінішке жауап берілген', 'Already answered'])
  return { a, s }
}
export async function answerAppeal(ctx: Ctx, { id, answer }: { id: string; answer: string }) {
  const { a, s } = await assignedAppeal(ctx, id)
  const reply = text(ctx, answer, ['Ответ', 'Жауап', 'Answer'])
  await notify(ctx, [s.userId], 'requests', ctx.actor.role === 'tutor' ? 'Тьютор ответил' : 'Куратор ответил', reply.slice(0, 120), '/app/requests')
  return ctx.db.update('appeals', a.id, { status: 'answered', answer: reply })
}
export async function forwardAppeal(ctx: Ctx, { id }: { id: string }) {
  const { a, s } = await assignedAppeal(ctx, id)
  const t = await openTicket(ctx, { title: a.body.slice(0, 80), category: 'repair', room: a.room ?? '—', description: a.body }, true)
  await notify(ctx, [s.userId], 'requests', 'Обращение передано в хозчасть', a.body.slice(0, 80), '/app/requests')
  return ctx.db.update('appeals', a.id, { status: 'forwarded', ticketId: t.id })
}

/* ---------------- repair requests: staff ask, the facilities office does, the author closes ---------------- */
async function openTicket(ctx: Ctx, input: Pick<TicketRow, 'title' | 'category' | 'room' | 'description'>, fromStudent: boolean) {
  const t = await ctx.db.insert('tickets', { id: newId(), ...input, authorId: ctx.actor.id, authorName: ctx.actor.name, fromStudent, status: 'new', createdAt: ctx.now.toISOString() })
  await notify(ctx, await staff(ctx, 'facilities'), 'requests', 'Новая заявка', `${t.title} · ${t.room}`, '/app/tickets')
  return t
}
const TICKET_STAFF = ['teacher', 'tutor', 'admin', 'deputy', 'director', 'office', 'accountant', 'admission', 'psychologist', 'medic', 'librarian', 'facilities'] as const
export async function tickets(ctx: Ctx) {
  only(ctx, ...TICKET_STAFF)
  const all = ['facilities', 'director', 'admin'].includes(ctx.actor.role)
  return (await ctx.db.list('tickets', all ? {} : { authorId: ctx.actor.id })).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
export async function sendTicket(ctx: Ctx, input: Pick<TicketRow, 'title' | 'category' | 'room' | 'description'>) {
  only(ctx, ...TICKET_STAFF)
  return openTicket(ctx, {
    title: text(ctx, input.title, ['Что сделать', 'Не істеу керек', 'What to do'], { min: 3, max: 120 }),
    category: oneOf(ctx, input.category, ['repair', 'tech', 'equipment'] as const),
    room: text(ctx, input.room, ['Место', 'Орны', 'Place'], { max: 40 }), description: optional(input.description) ?? '',
  }, false)
}
/** new → work (someone is named) → done (facilities) → closed (the author agrees), or back to work */
export async function moveTicket(ctx: Ctx, input: { id: string; status: TicketStatus; assignee?: string }) {
  const t = (await ctx.db.get('tickets', input.id)) ?? missing(ctx)
  const facilities = ctx.actor.role === 'facilities'
  const author = t.authorId === ctx.actor.id
  if (!facilities && !author) missing(ctx)
  const step = `${t.status}>${oneOf(ctx, input.status, ['new', 'work', 'done', 'closed'] as const)}`
  const allowed = [...(facilities ? ['new>work', 'work>work', 'work>done'] : []), ...(author ? ['done>closed', 'done>work'] : [])]
  if (!allowed.includes(step)) conflict(ctx, ['Так изменить статус нельзя', 'Мәртебені бұлай өзгертуге болмайды', 'The status cannot change this way'])
  const patch: Partial<TicketRow> = { status: input.status }
  if (step === 'new>work' || step === 'work>work') patch.assignee = text(ctx, input.assignee, ['Исполнитель', 'Орындаушы', 'Assignee'], { max: 80 })
  if (input.status === 'closed') patch.closedAt = ctx.now.toISOString()
  const targets = facilities ? [t.authorId] : await staff(ctx, 'facilities')
  await notify(ctx, targets, 'requests', 'Заявка обновлена', t.title, '/app/tickets')
  const saved = await ctx.db.update('tickets', t.id, patch)
  if (input.status === 'closed') {
    for (const a of await ctx.db.list('appeals', { ticketId: t.id })) await ctx.db.update('appeals', a.id, { status: 'closed' })
  }
  return saved
}

/* ---------------- certificates ---------------- */
export const CERT_KINDS = ['study', 'transcript', 'military'] as const satisfies CertKind[]
export async function certificates(ctx: Ctx, { studentId }: { studentId?: string }) {
  const where = ctx.actor.role === 'office' ? {} : { studentId: (await selfOrChild(ctx, studentId)).id }
  const rows = (await ctx.db.list('certificates', where)).sort((a, b) => b.number - a.number)
  return named(ctx, rows)
}
export async function orderCertificate(ctx: Ctx, input: { studentId?: string; kind: CertKind; lang: Locale; copies: number; place?: string }): Promise<CertificateRow> {
  const s = await selfOrChild(ctx, input.studentId)
  const kind = oneOf(ctx, input.kind, CERT_KINDS)
  if ((await ctx.db.list('certificates', { studentId: s.id, kind, status: 'new' })).length) {
    conflict(ctx, ['Такая справка уже заказана и готовится', 'Мұндай анықтамаға тапсырыс берілген', 'This certificate is already ordered'])
  }
  const c = await ctx.db.insert('certificates', {
    id: newId(), number: Math.max(0, ...(await ctx.db.list('certificates')).map((x) => x.number)) + 1, studentId: s.id, kind,
    lang: oneOf(ctx, input.lang, ['ru', 'kz', 'en'] as const), copies: whole(ctx, input.copies, 1, 5), place: optional(input.place, 160), status: 'new', createdAt: ctx.now.toISOString(),
  })
  await notify(ctx, await staff(ctx, 'office'), 'requests', 'Заказана справка', short(s.fullName), '/app/office/certificates')
  return c
}
export async function decideCertificate(ctx: Ctx, input: { id: string; status: 'ready' | 'issued' | 'rejected'; note?: string }) {
  only(ctx, 'office')
  const c = (await ctx.db.get('certificates', input.id)) ?? missing(ctx)
  const status = oneOf(ctx, input.status, ['ready', 'issued', 'rejected'] as const)
  if (!['new>ready', 'new>rejected', 'ready>issued'].includes(`${c.status}>${status}`)) conflict(ctx, ['Так изменить статус нельзя', 'Мәртебені бұлай өзгертуге болмайды', 'The status cannot change this way'])
  const note = status === 'rejected' ? text(ctx, input.note, reasonLabel, { max: 250 }) : optional(input.note, 250)
  const s = await student(ctx, c.studentId)
  if (status !== 'issued') await notify(ctx, [s.userId, ...(await parentsOf(ctx, s.id))], 'requests', status === 'ready' ? 'Справка готова' : 'В справке отказано', note ?? 'Заберите в учебной части', '/app/certificates')
  return ctx.db.update('certificates', c.id, { status, note })
}
/** what the certificate says: the template lives in the interface, the facts come from here */
export async function certificateFacts(ctx: Ctx, { id }: { id: string }) {
  only(ctx, 'office')
  const c = (await ctx.db.get('certificates', id)) ?? missing(ctx)
  const s = await student(ctx, c.studentId)
  const g = (await ctx.db.get('groups', s.groupId)) ?? missing(ctx)
  return { certificate: c, fullName: s.fullName, birthDate: s.birthDate, groupName: g.name, course: g.course, specialty: g.specialty, funding: s.funding, average: s.average }
}

