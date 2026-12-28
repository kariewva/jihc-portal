/** Parents, curators, admission, the package for the state systems */
import type { ApplicationRow, Ctx, DocKind, GovSystem, StudentRow } from '../db'
import {
  activeGroups, audit, child, conflict, curated, day, fail, groupNames, invalid, missing, newId, notify, oneOf, only, self, short, staff, text, today,
} from '../kit'
import { debtOf, statusFor } from './payments'
import { ownFile } from './students'
import { curatorAcademic } from './study'

/* ---------------- parent ---------------- */
export async function family(ctx: Ctx) {
  only(ctx, 'parent')
  const links = await ctx.db.list('parentLinks', { parentId: ctx.actor.id })
  const names = await groupNames(ctx)
  return Promise.all(
    links.map(async ({ studentId, relation }) => {
      const s = (await ctx.db.get('students', studentId)) ?? missing(ctx)
      const { debt, dueDate, status } = await debtOf(ctx, s)
      return { studentId, relation, fullName: s.fullName, groupName: names.get(s.groupId) ?? '', average: s.average, attendanceRate: s.attendanceRate, dormRoom: s.dormRoom, debt, dueDate, payStatus: status }
    }),
  )
}
/** a one-time code the student gives to a parent; valid for three days */
export async function parentCode(ctx: Ctx) {
  const s = await self(ctx)
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  const code = [...bytes].map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('')
  await ctx.db.insert('parentCodes', { id: newId(), studentId: s.id, code, expiresAt: new Date(ctx.now.getTime() + 3 * 86400000).toISOString() })
  return { code }
}
export async function linkChild(ctx: Ctx, input: { code: string; relation?: string }) {
  only(ctx, 'parent')
  const code = text(ctx, input.code, ['Код', 'Код', 'Code'], { max: 20 }).toUpperCase()
  const [c] = await ctx.db.list('parentCodes', { code })
  if (!c || c.usedAt || c.expiresAt < ctx.now.toISOString()) fail(ctx, 404, 'NOT_FOUND', ['Код не подходит или устарел', 'Код жарамсыз немесе мерзімі өткен', 'The code is wrong or has expired'])
  if ((await ctx.db.list('parentLinks', { parentId: ctx.actor.id, studentId: c.studentId })).length) conflict(ctx, ['Этот ребёнок уже добавлен', 'Бұл бала қосылған', 'This child is already added'])
  await ctx.db.insert('parentLinks', { id: newId(), parentId: ctx.actor.id, studentId: c.studentId, relation: input.relation === 'father' || input.relation === 'mother' ? input.relation : 'guardian' })
  await ctx.db.update('parentCodes', c.id, { usedAt: ctx.now.toISOString() })
  await audit(ctx, 'family.link', 'student', c.studentId)
  return { studentId: c.studentId }
}
/** the study part of the parent's page; care records, appeals and clubs are never here */
export async function childStudy(ctx: Ctx, { studentId }: { studentId: string }) {
  const s = await child(ctx, studentId)
  return { studentId: s.id, average: s.average, attendanceRate: s.attendanceRate, excuses: await ctx.db.list('excuses', { studentId: s.id }) }
}

/* ---------------- curator ---------------- */
export async function curatorGroup(ctx: Ctx) {
  const list = await curated(ctx)
  const [names, pay, records, exemptions, academic] = await Promise.all([groupNames(ctx), statusFor(ctx, list), ctx.db.list('careRecords'), ctx.db.list('exemptions'), curatorAcademic(ctx, list.map(s => s.id), [...new Set(list.map(s => s.groupId))])])
  const now = today(ctx)
  return list
    .map((s) => ({
      studentId: s.id, fullName: s.fullName, groupId: s.groupId, groupName: names.get(s.groupId) ?? '', average: s.average, attendanceRate: s.attendanceRate, pay: pay.get(s.id)!,
      academic: academic.get(s.id),
      phone: s.phone, parentName: s.parentName, parentPhone: s.parentPhone,
      /** only the fact that attention is needed, never why */
      attention: records.some((r) => r.studentId === s.id && !!r.flagUntil && r.flagUntil >= now),
      exemptUntil: exemptions.filter((e) => e.studentId === s.id && e.from <= now && e.to >= now).map((e) => e.to).sort().at(-1),
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
}

/* ---------------- package for Balazhan and SmartNation: the curator copies it by hand ---------------- */
export const GOV_FIELDS = {
  balazhan: ['iin', 'lastName', 'firstName', 'birthDate', 'gender', 'citizenship', 'address', 'parentName', 'parentPhone', 'parentWork'],
  smartnation: ['iin', 'fullName', 'birthDate', 'groupName', 'course', 'specialty', 'funding', 'school', 'phone', 'address', 'parentName', 'parentPhone'],
} as const
export type GovField = (typeof GOV_FIELDS)[GovSystem][number]

async function govValues(ctx: Ctx, s: StudentRow, system: GovSystem) {
  const g = await ctx.db.get('groups', s.groupId)
  const [lastName, ...rest] = s.fullName.split(' ')
  const all: Record<GovField, string> = {
    iin: s.iin, fullName: s.fullName, lastName, firstName: rest.join(' '), birthDate: s.birthDate, gender: s.gender, citizenship: s.citizenship, address: s.address, phone: s.phone, school: s.school,
    parentName: s.parentName, parentPhone: s.parentPhone, parentWork: s.parentWork, groupName: g?.name ?? '', course: String(g?.course ?? ''), specialty: g?.specialty ?? '', funding: s.funding,
  }
  return GOV_FIELDS[system].map((field) => ({ field, value: all[field] }))
}
/** a short fingerprint: tells that the data changed after the transfer without keeping a second copy of it */
async function hashOf(values: { value: string }[]) {
  const bytes = new TextEncoder().encode(values.map((v) => v.value).join('\n'))
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const system = (ctx: Ctx, v: unknown) => oneOf(ctx, v, ['balazhan', 'smartnation'] as const)

export async function govList(ctx: Ctx, input: { system: GovSystem }) {
  const sys = system(ctx, input.system)
  const list = await curated(ctx)
  const [done, names] = await Promise.all([ctx.db.list('govTransfers', { system: sys }), groupNames(ctx)])
  return Promise.all(
    list.sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru')).map(async (s) => {
      const t = done.find((d) => d.studentId === s.id)
      const state = !t ? 'none' : t.hash === (await hashOf(await govValues(ctx, s, sys))) ? 'done' : 'changed'
      return { studentId: s.id, fullName: s.fullName, groupName: names.get(s.groupId) ?? '', state: state as 'none' | 'done' | 'changed', at: t?.at }
    }),
  )
}
export async function govStudent(ctx: Ctx, input: { system: GovSystem; id: string }) {
  const s = (await curated(ctx)).find((x) => x.id === input.id) ?? missing(ctx)
  const sys = system(ctx, input.system)
  await audit(ctx, 'gov.open', 'student', s.id, sys)
  return { studentId: s.id, fullName: s.fullName, fields: await govValues(ctx, s, sys) }
}
export async function govExport(ctx: Ctx, input: { system: GovSystem }) {
  const sys = system(ctx, input.system)
  const list = await curated(ctx)
  await audit(ctx, 'gov.export', 'group', list[0]?.groupId ?? '', `${sys}: ${list.length}`)
  return { fields: [...GOV_FIELDS[sys]], rows: await Promise.all(list.map(async (s) => (await govValues(ctx, s, sys)).map((f) => f.value))) }
}
export async function govMark(ctx: Ctx, input: { system: GovSystem; id: string }) {
  const s = (await curated(ctx)).find((x) => x.id === input.id) ?? missing(ctx)
  const sys = system(ctx, input.system)
  const row = { hash: await hashOf(await govValues(ctx, s, sys)), byName: ctx.actor.name, at: ctx.now.toISOString() }
  const [was] = await ctx.db.list('govTransfers', { studentId: s.id, system: sys })
  await audit(ctx, 'gov.transfer', 'student', s.id, sys)
  return was ? ctx.db.update('govTransfers', was.id, row) : ctx.db.insert('govTransfers', { id: newId(), studentId: s.id, system: sys, ...row })
}

/* ---------------- admission ---------------- */
export const DOC_KINDS = ['id', 'school', 'medical', 'photo'] as const satisfies DocKind[]
export const SPECIALTIES = { 'Информационные технологии': 'F', 'Учёт и аудит': 'D' } as const
export const APPLICATION_STEPS = 5

export async function myApplication(ctx: Ctx): Promise<ApplicationRow> {
  only(ctx, 'applicant')
  const [a] = await ctx.db.list('applications', { userId: ctx.actor.id })
  return a ?? ctx.db.insert('applications', {
    id: newId(), userId: ctx.actor.id, status: 'draft', step: 1, fullName: '', birthDate: '', gender: ctx.actor.gender ?? 'female', iin: '', phone: '', address: '', school: '', specialty: '', funding: 'paid',
    parentName: '', parentPhone: '', parentWork: '', documents: {}, consent: false,
  })
}
const EDITABLE = ['fullName', 'birthDate', 'gender', 'iin', 'phone', 'address', 'school', 'specialty', 'funding', 'parentName', 'parentPhone', 'parentWork'] as const
async function editable(ctx: Ctx) {
  const a = await myApplication(ctx)
  if (a.status !== 'draft' && a.status !== 'returned') conflict(ctx, ['Анкета уже отправлена, менять её нельзя', 'Сауалнама жіберілген, өзгертуге болмайды', 'The form is sent and cannot be changed'])
  return a
}
export async function saveApplication(ctx: Ctx, input: Partial<ApplicationRow>) {
  const a = await editable(ctx)
  const patch: Partial<ApplicationRow> = {}
  for (const k of EDITABLE) if (typeof input[k] === 'string') Object.assign(patch, { [k]: input[k].trim().slice(0, 300) })
  if (patch.gender) oneOf(ctx, patch.gender, ['male', 'female'] as const)
  if (patch.funding) oneOf(ctx, patch.funding, ['paid', 'grant'] as const)
  if (typeof input.consent === 'boolean') patch.consent = input.consent
  if (Number.isInteger(input.step)) patch.step = Math.min(APPLICATION_STEPS, Math.max(1, input.step!))
  return ctx.db.update('applications', a.id, patch)
}
export async function attachDocument(ctx: Ctx, input: { kind: DocKind; fileId: string }) {
  const a = await editable(ctx)
  const kind = oneOf(ctx, input.kind, DOC_KINDS)
  const fileId = (await ownFile(ctx, input.fileId)) ?? missing(ctx)
  return ctx.db.update('applications', a.id, { documents: { ...a.documents, [kind]: { fileId, original: false } } })
}
/** what is still missing before the form can be sent, by step */
export function applicationGaps(a: ApplicationRow) {
  const gaps: { step: number; field: string }[] = []
  const need = (step: number, field: string, ok: boolean) => { if (!ok) gaps.push({ step, field }) }
  need(1, 'fullName', a.fullName.trim().split(/\s+/).length >= 2)
  need(1, 'birthDate', /^\d{4}-\d{2}-\d{2}$/.test(a.birthDate))
  need(1, 'iin', /^\d{12}$/.test(a.iin))
  need(1, 'phone', a.phone.replace(/\D/g, '').length >= 10)
  need(1, 'address', a.address.length >= 5)
  need(2, 'school', a.school.length >= 2)
  need(2, 'specialty', a.specialty in SPECIALTIES)
  need(3, 'parentName', a.parentName.trim().split(/\s+/).length >= 2)
  need(3, 'parentPhone', a.parentPhone.replace(/\D/g, '').length >= 10)
  for (const k of DOC_KINDS) need(4, k, !!a.documents[k])
  need(5, 'consent', a.consent)
  return gaps
}
export async function submitApplication(ctx: Ctx) {
  const a = await editable(ctx)
  if (applicationGaps(a).length) invalid(ctx, ['Заполните все поля и приложите документы', 'Барлық өрістерді толтырып, құжаттарды тіркеңіз', 'Fill in every field and attach the documents'])
  day(ctx, a.birthDate)
  await notify(ctx, await staff(ctx, 'admission'), 'requests', 'Новая анкета', a.fullName, '/app/admission')
  return ctx.db.update('applications', a.id, { status: 'review', submittedAt: ctx.now.toISOString(), comment: undefined })
}
export async function applications(ctx: Ctx) {
  only(ctx, 'admission', 'director')
  // the IIN stays closed until a form is opened
  return (await ctx.db.list('applications')).filter((a) => a.status !== 'draft').map((a) => ({ ...a, iin: '' })).sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''))
}
async function received(ctx: Ctx, id: string) {
  only(ctx, 'admission')
  const a = await ctx.db.get('applications', id)
  return a && a.status !== 'draft' ? a : missing(ctx)
}
export async function application(ctx: Ctx, { id }: { id: string }) {
  const a = await received(ctx, id)
  await audit(ctx, 'application.open', 'application', id)
  return a
}
export async function markOriginal(ctx: Ctx, input: { id: string; kind: DocKind; original: boolean }) {
  const a = await received(ctx, input.id)
  const kind = oneOf(ctx, input.kind, DOC_KINDS)
  const doc = a.documents[kind] ?? missing(ctx)
  if (a.status !== 'review') conflict(ctx, ['Анкета не на проверке', 'Сауалнама тексеруде емес', 'The form is not under review'])
  return ctx.db.update('applications', a.id, { documents: { ...a.documents, [kind]: { ...doc, original: input.original === true } } })
}
export async function decideApplication(ctx: Ctx, input: { id: string; status: 'accepted' | 'returned' | 'rejected'; comment?: string }) {
  const a = await received(ctx, input.id)
  const status = oneOf(ctx, input.status, ['accepted', 'returned', 'rejected'] as const)
  if (a.status !== 'review') conflict(ctx, ['Анкета не на проверке', 'Сауалнама тексеруде емес', 'The form is not under review'])
  if (status === 'accepted' && DOC_KINDS.some((k) => !a.documents[k]?.original)) conflict(ctx, ['Сначала отметьте оригиналы всех документов', 'Алдымен барлық құжаттың түпнұсқасын белгілеңіз', 'Mark the originals of every document first'])
  const comment = status === 'accepted' ? undefined : text(ctx, input.comment, ['Комментарий', 'Пікір', 'Comment'], { min: 3, max: 500 })
  await audit(ctx, `application.${status}`, 'application', a.id, a.fullName)
  await notify(ctx, [a.userId], 'requests', 'Решение по анкете', comment ?? 'Документы приняты', '/app/application')
  return ctx.db.update('applications', a.id, { status, comment })
}
/** the order is out: every accepted applicant becomes a student of a first-year group of their specialty */
export async function enrol(ctx: Ctx, input: { orderNo: string }) {
  only(ctx, 'admission')
  const orderNo = text(ctx, input.orderNo, ['Номер приказа', 'Бұйрық нөмірі', 'Order number'], { max: 40 })
  const list = await ctx.db.list('applications', { status: 'accepted' })
  if (!list.length) conflict(ctx, ['Нет принятых заявок', 'Қабылданған өтінімдер жоқ', 'There are no accepted applications'])
  const groups = await activeGroups(ctx)
  const placed: { fullName: string; groupName: string }[] = []
  for (const a of list) {
    const letter = SPECIALTIES[a.specialty as keyof typeof SPECIALTIES]
    if ((await ctx.db.list('students', { iin: a.iin })).length) conflict(ctx, [`${a.fullName}: студент с таким ИИН уже есть`, `${a.fullName}: мұндай ЖСН бар студент бар`, `${a.fullName}: a student with this IIN already exists`])
    let g = groups.find((x) => x.course === 1 && x.name.startsWith(`1${letter}`))
    if (!g) {
      g = await ctx.db.insert('groups', { id: newId(), name: `1${letter}-1`, course: 1, specialty: a.specialty })
      groups.push(g)
    }
    const id = newId()
    await ctx.db.insert('students', {
      id, userId: a.userId, fullName: a.fullName, gender: a.gender, groupId: g.id, funding: a.funding, average: 0, attendanceRate: 100, birthDate: a.birthDate, iin: a.iin, citizenship: 'Казахстан',
      address: a.address, phone: a.phone, school: a.school, parentName: a.parentName, parentPhone: a.parentPhone, parentWork: a.parentWork,
      contractNo: a.funding === 'paid' ? `Д-${today(ctx).slice(0, 4)}-${a.iin.slice(-4)}` : undefined,
    })
    await ctx.db.update('applications', a.id, { status: 'enrolled' })
    await ctx.db.update('users', a.userId, { role: 'student' })
    await notify(ctx, [a.userId], 'requests', 'Вы зачислены', `Группа ${g.name}, приказ ${orderNo}`, '/app')
    placed.push({ fullName: short(a.fullName), groupName: g.name })
  }
  await audit(ctx, 'application.enrol', 'order', orderNo, String(placed.length))
  return { placed }
}
