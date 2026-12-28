/** Deputy director and director: weeks of the timetable, workload, approvals, the summary of the college */
import type { ApprovalRow, Ctx, LessonChangeRow, SlotRow } from '../db'
import type { Lesson } from '@/types'
import { bellsFor, type Course } from '@/utils/bells'
import {
  activeGroups, audit, conflict, day, daysBetween, inTimetable, invalid, missing, mondayOf, newId, notify, oneOf, only, optional, plusDays, say, staff, text, today, whole,
} from '../kit'
import { accounts } from './payments'
import { freeRoomFrom } from './rooms'

export const SEMESTER_WEEKS = 18

/** a student sees their group, a teacher their own lessons; any group can be opened by name */
export async function mySchedule(ctx: Ctx, input: { from: string; to: string; groupName?: string; allGroups?: unknown; regular?: unknown }) {
  const from = day(ctx, input.from)
  const to = day(ctx, input.to)
  if (daysBetween(from, to) > 62) invalid(ctx, ['Слишком длинный период', 'Кезең тым ұзақ', 'The period is too long'])
  const on = (v: unknown) => v === true || v === 'true'
  const own = !input.groupName && !on(input.allGroups)
  let groupName = input.groupName
  if (own && ctx.actor.role === 'student') {
    const [s] = await ctx.db.list('students', { userId: ctx.actor.id })
    groupName = s && (await ctx.db.get('groups', s.groupId))?.name
    if (!groupName) return []
  }
  const lessons = await withTopics(ctx, await lessonsOf(ctx, from, to, groupName, on(input.regular)))
  if (!own || ctx.actor.role !== 'teacher') return lessons
  const me = await ctx.db.get('users', ctx.actor.id)
  return me ? lessons.filter((l) => l.teacher === inTimetable(me)) : []
}
async function withTopics(ctx: Ctx, lessons: Lesson[]): Promise<Lesson[]> {
  const topics = lessons.length ? await ctx.db.list('lessonTopics', { groupId: [...new Set(lessons.map((l) => l.groupId))] }) : []
  const at = new Map(topics.map((x) => [`${x.groupId}|${x.date}|${x.pair}|${x.subjectId}`, x.topic]))
  return lessons.map((l) => ({ ...l, topic: at.get(`${l.groupId}|${l.date}|${l.pair}|${l.subjectId}`) }))
}
/** the teacher of the lesson, or the one replaced that day, says what it is about; an empty topic is taken away */
export async function saveTopics(ctx: Ctx, input: { topics: { date: string; groupId: string; pair: number; topic: string }[] }) {
  only(ctx, 'teacher')
  if (!Array.isArray(input.topics) || !input.topics.length || input.topics.length > 200) invalid(ctx, ['Впишите хотя бы одну тему', 'Кемінде бір тақырып жазыңыз', 'Write at least one topic'])
  const me = (await ctx.db.get('users', ctx.actor.id)) ?? missing(ctx)
  const groups = await ctx.db.list('groups')
  for (const x of input.topics) {
    const date = day(ctx, x?.date)
    const g = groups.find((y) => y.id === x.groupId) ?? missing(ctx)
    const l = (await lessonsOf(ctx, date, date, g.name)).find((y) => y.pair === x.pair && !y.cancelled && [y.teacher, y.substitution?.originalTeacher].includes(inTimetable(me)))
    if (!l) return invalid(ctx, ['По расписанию этого урока у вас нет: проверьте дату и пару', 'Кестеде сізде бұл сабақ жоқ: күні мен жұбын тексеріңіз', 'This lesson is not yours in the timetable: check the date and the period'])
    const topic = optional(x.topic, 160)
    const [old] = await ctx.db.list('lessonTopics', { groupId: g.id, date, pair: l.pair })
    const values = { subjectId: l.subjectId, byName: ctx.actor.name }
    if (!topic) {
      if (old) await ctx.db.remove('lessonTopics', old.id)
    } else if (old) await ctx.db.update('lessonTopics', old.id, { ...values, topic })
    else await ctx.db.insert('lessonTopics', { id: newId(), date, groupId: g.id, pair: l.pair, ...values, topic })
  }
  return { saved: input.topics.length }
}

/* ---------------- timetable: a weekly template plus the changes of single days ---------------- */
export async function lessonsOf(ctx: Ctx, from: string, to: string, groupName?: string, regular = false): Promise<Lesson[]> {
  const [slots, changes, groups] = await Promise.all([ctx.db.list('slots', { groupName }), regular ? [] : ctx.db.list('lessonChanges', { groupName }), ctx.db.list('groups')])
  const out: Lesson[] = []
  for (let date = from; date <= to; date = plusDays(date, 1)) {
    const weekday = daysBetween(mondayOf(date), date)
    for (const s of slots) if (s.weekday === weekday) {
      const g = groups.find((x) => x.name === s.groupName)
      const course = (g?.course ?? Number(s.groupName[0])) as Course
      const bell = bellsFor(course)[s.pair - 1]
      if (!bell) continue
      out.push(applyChange({
        id: `${s.id}:${date}`, date, pair: s.pair, start: bell.start, end: bell.end, halves: bell.halves, lunch: bell.lunch, course, subjectId: s.subjectId, subject: s.subject, type: s.type,
        teacher: s.teacher, room: s.room, groupId: g?.id ?? s.groupName, groupName: s.groupName,
      }, changes, ctx))
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.pair - b.pair)
}
export function applyChange(l: Lesson, changes: LessonChangeRow[], ctx: Pick<Ctx, 'locale'>): Lesson {
  const c = changes.filter((x) => x.date === l.date && x.pair === l.pair && x.groupName === l.groupName).at(-1)
  if (!c) return l
  if (c.kind === 'cancel') return { ...l, cancelled: true }
  if (c.kind === 'room') return { ...l, room: c.room!, substitution: { note: say(ctx, ['Перенос в другую аудиторию', 'Басқа аудиторияға ауыстырылды', 'Moved to another room']) } }
  return { ...l, teacher: c.teacher!, substitution: { originalTeacher: l.teacher, note: say(ctx, ['Замена преподавателя', 'Оқытушы ауыстырылды', 'Substitute teacher']) } }
}
export const changesFor = (ctx: Ctx) => ctx.db.list('lessonChanges')

export type Issue =
  | { kind: 'absent'; lesson: Lesson; reason: string; free: string[] }
  | { kind: 'teacher' | 'room'; lesson: Lesson; other: string }
  | { kind: 'hours'; groupName: string; subject: string; have: number; need: number }

export async function week(ctx: Ctx, input: { monday: string }) {
  only(ctx, 'deputy', 'director', 'admin', 'office')
  const monday = mondayOf(day(ctx, input.monday))
  const to = plusDays(monday, 4)
  const [lessons, absences, confirmed, load, groups] = await Promise.all([
    lessonsOf(ctx, monday, to), ctx.db.list('teacherAbsences'), ctx.db.list('weeks', { monday }), ctx.db.list('workload'), activeGroups(ctx),
  ])
  const issues: Issue[] = []
  const live = lessons.filter((l) => !l.cancelled)
  const teachers = [...new Set(lessons.map((l) => l.teacher))]
  const awayOn = (teacher: string, date: string) => absences.find((a) => a.teacher === teacher && a.from <= date && a.to >= date)
  for (const l of live) {
    const same = live.filter((x) => x !== l && x.date === l.date && x.pair === l.pair)
    const away = awayOn(l.teacher, l.date)
    if (away) issues.push({ kind: 'absent', lesson: l, reason: away.reason, free: teachers.filter((x) => x !== l.teacher && !awayOn(x, l.date) && !same.some((y) => y.teacher === x)) })
    // each clash is told once, for the later group
    const twin = same.find((x) => x.teacher === l.teacher && x.groupName < l.groupName)
    if (twin) issues.push({ kind: 'teacher', lesson: l, other: twin.groupName })
    const neighbour = same.find((x) => x.room === l.room && x.groupName < l.groupName && l.room !== 'Спортзал')
    if (neighbour) issues.push({ kind: 'room', lesson: l, other: neighbour.groupName })
  }
  for (const w of load) {
    const groupName = groups.find((g) => g.id === w.groupId)?.name
    if (!groupName) continue
    const have = live.filter((l) => l.groupName === groupName && l.subject === w.subject).length * 2
    const need = Math.round(w.autumn / SEMESTER_WEEKS)
    if (have < need) issues.push({ kind: 'hours', groupName, subject: w.subject, have, need })
  }
  return { monday, lessons, issues, confirmed: confirmed[0] ?? null, blocking: issues.filter((i) => i.kind !== 'hours').length }
}
export async function weekList(ctx: Ctx) {
  only(ctx, 'deputy', 'director', 'admin', 'office')
  const start = mondayOf(today(ctx))
  const done = await ctx.db.list('weeks')
  return Array.from({ length: 6 }, (_, i) => plusDays(start, (i - 1) * 7)).map((monday) => ({ monday, confirmed: done.some((w) => w.monday === monday) }))
}
export async function changeLesson(ctx: Ctx, input: { date: string; groupName: string; pair: number; kind: LessonChangeRow['kind']; teacher?: string; room?: string }) {
  only(ctx, 'deputy')
  const date = day(ctx, input.date)
  if (date < today(ctx)) invalid(ctx, ['Прошедший урок изменить нельзя', 'Өткен сабақты өзгертуге болмайды', 'A past lesson cannot be changed'])
  const kind = oneOf(ctx, input.kind, ['substitute', 'room', 'cancel'] as const)
  const dayLessons = await lessonsOf(ctx, date, date)
  const l = dayLessons.find((x) => x.groupName === input.groupName && x.pair === input.pair) ?? missing(ctx)
  const others = dayLessons.filter((x) => x.pair === l.pair && x.groupName !== l.groupName && !x.cancelled)
  const row: LessonChangeRow = { id: newId(), date, groupName: l.groupName, pair: l.pair, kind, byName: ctx.actor.name }
  if (kind === 'substitute') {
    row.teacher = text(ctx, input.teacher, ['Преподаватель', 'Оқытушы', 'Teacher'], { max: 80 })
    if (others.some((x) => x.teacher === row.teacher)) conflict(ctx, ['Этот преподаватель занят на этой паре', 'Бұл оқытушы осы сабақта бос емес', 'This teacher has another lesson then'])
    if ((await ctx.db.list('teacherAbsences', { teacher: row.teacher })).some((a) => a.from <= date && a.to >= date)) conflict(ctx, ['Этот преподаватель отсутствует', 'Бұл оқытушы жоқ', 'This teacher is away'])
  }
  if (kind === 'room') {
    row.room = text(ctx, input.room, ['Кабинет', 'Кабинет', 'Room'], { max: 40 })
    if (others.some((x) => x.room === row.room)) conflict(ctx, ['Этот кабинет занят другой группой', 'Бұл кабинетте басқа топ бар', 'Another group has this room then'])
    await freeRoomFrom(ctx, row.room, date, l.start, l.end)
  }
  for (const old of await ctx.db.list('lessonChanges', { date, groupName: l.groupName, pair: l.pair })) await ctx.db.remove('lessonChanges', old.id)
  await ctx.db.insert('lessonChanges', row)
  await audit(ctx, `lesson.${kind}`, 'lesson', l.id, `${l.groupName}, ${date}, ${l.pair}: ${row.teacher ?? row.room ?? ''}`)
  const g = (await ctx.db.list('groups', { name: l.groupName }))[0]
  const students = g ? await ctx.db.list('students', { groupId: g.id }) : []
  await notify(ctx, [...students.map((s) => s.userId), g?.curatorId], 'schedule', 'Изменение в расписании', `${l.groupName}, ${date}, ${l.pair} пара: ${l.subject}`, '/app/schedule')
  return row
}
export async function confirmWeek(ctx: Ctx, input: { monday: string }) {
  only(ctx, 'deputy')
  const w = await week(ctx, input)
  if (w.confirmed) conflict(ctx, ['Неделя уже подтверждена', 'Апта бекітілген', 'The week is already confirmed'])
  if (w.blocking) conflict(ctx, [`Осталось решить: ${w.blocking}`, `Шешілмеген: ${w.blocking}`, `Still to resolve: ${w.blocking}`])
  await audit(ctx, 'week.confirm', 'week', w.monday)
  return ctx.db.insert('weeks', { id: newId(), monday: w.monday, confirmedBy: ctx.actor.name, confirmedAt: ctx.now.toISOString() })
}
export async function teacherAbsences(ctx: Ctx) {
  only(ctx, 'deputy', 'director')
  return (await ctx.db.list('teacherAbsences')).filter((a) => a.to >= today(ctx)).sort((a, b) => a.from.localeCompare(b.from))
}
export async function addTeacherAbsence(ctx: Ctx, input: { teacher: string; from: string; to: string; reason: string }) {
  only(ctx, 'deputy')
  const from = day(ctx, input.from)
  const to = day(ctx, input.to)
  if (to < from) invalid(ctx, ['Дата окончания раньше начала', 'Аяқталу күні басталудан бұрын', 'The end is before the start'])
  const teacher = text(ctx, input.teacher, ['Преподаватель', 'Оқытушы', 'Teacher'], { max: 80 })
  const row = await ctx.db.insert('teacherAbsences', { id: newId(), teacher, from, to, reason: text(ctx, input.reason, ['Причина', 'Себебі', 'Reason'], { max: 120 }) })
  // a confirmed week with new gaps needs a new look
  for (const w of await ctx.db.list('weeks')) if (w.monday <= to && plusDays(w.monday, 4) >= from && w.monday >= mondayOf(today(ctx))) await ctx.db.remove('weeks', w.id)
  await audit(ctx, 'teacher.absence', 'teacher', row.id, `${teacher}: ${from} – ${to}`)
  return row
}

export interface SlotImport { groupName: string; weekday: number; pair: number; subject: string; teacher: string; room: string }
/** The timetable file replaces the weekly template of the groups it names; nothing is saved while it has errors */
export async function importSlots(ctx: Ctx, input: { rows: SlotImport[]; apply?: boolean }) {
  only(ctx, 'office', 'admin', 'deputy')
  if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length > 5000) invalid(ctx, ['В файле нет строк расписания', 'Файлда кесте жолдары жоқ', 'The file has no timetable rows'])
  const [groups, rooms, known] = await Promise.all([activeGroups(ctx), ctx.db.list('rooms'), ctx.db.list('slots')])
  // a subject keeps its id in a new timetable: its grades and attendance hang on it
  const idOf = new Map(known.map((s) => [s.subject, s.subjectId]))
  const errors: { row: number; kind: 'group' | 'room' | 'time' | 'empty' | 'clash'; value: string }[] = []
  const slots: SlotRow[] = []
  input.rows.forEach((r, i) => {
    const s = { groupName: String(r?.groupName ?? '').trim(), subject: String(r?.subject ?? '').trim(), teacher: String(r?.teacher ?? '').trim(), room: String(r?.room ?? '').trim() }
    const row = i + 2 // the first line of the file is the header
    if (!groups.some((g) => g.name === s.groupName)) return errors.push({ row, kind: 'group', value: s.groupName })
    if (!rooms.some((x) => x.name === s.room)) return errors.push({ row, kind: 'room', value: s.room })
    if (!Number.isInteger(r.weekday) || r.weekday < 0 || r.weekday > 4 || !Number.isInteger(r.pair) || r.pair < 1 || r.pair > 6) return errors.push({ row, kind: 'time', value: `${r.weekday} / ${r.pair}` })
    if (!s.subject || !s.teacher) return errors.push({ row, kind: 'empty', value: s.groupName })
    const clash = slots.find((x) => x.weekday === r.weekday && x.pair === r.pair && (x.groupName === s.groupName || x.teacher === s.teacher || (x.room === s.room && s.room !== 'Спортзал')))
    if (clash) return errors.push({ row, kind: 'clash', value: `${s.groupName} / ${clash.groupName}` })
    return slots.push({ id: newId(), ...s, weekday: r.weekday, pair: r.pair, subjectId: idOf.get(s.subject) ?? s.subject, type: 'practice' })
  })
  if (input.apply) {
    if (errors.length) conflict(ctx, ['Исправьте ошибки в файле и загрузите его снова', 'Файлдағы қателерді түзетіп, қайта жүктеңіз', 'Fix the errors in the file and load it again'])
    const names = [...new Set(slots.map((s) => s.groupName))]
    for (const old of await ctx.db.list('slots', { groupName: names })) await ctx.db.remove('slots', old.id)
    for (const s of slots) await ctx.db.insert('slots', s)
    await audit(ctx, 'timetable.import', 'timetable', names.join(', '), String(slots.length))
  }
  return { read: input.rows.length, good: slots.length, errors, applied: !!input.apply }
}

/* ---------------- workload ---------------- */
async function approval(ctx: Ctx, kind: ApprovalRow['kind']): Promise<ApprovalRow> {
  const [a] = await ctx.db.list('approvals', { kind })
  return a ?? { id: kind, kind, status: 'draft' }
}
export async function workload(ctx: Ctx) {
  only(ctx, 'deputy', 'director')
  const [lines, norms, groups] = await Promise.all([ctx.db.list('workload'), ctx.db.list('teacherNorms'), ctx.db.list('groups')])
  return {
    lines: lines.map((l) => ({ ...l, groupName: groups.find((g) => g.id === l.groupId)?.name ?? '' })).sort((a, b) => a.groupName.localeCompare(b.groupName) || a.subject.localeCompare(b.subject, 'ru')),
    teachers: norms.map((n) => {
      const own = lines.filter((l) => l.teacher === n.teacher)
      const autumn = own.reduce((a, l) => a + l.autumn, 0)
      const spring = own.reduce((a, l) => a + l.spring, 0)
      return { teacher: n.teacher, norm: n.norm, autumn, spring, year: autumn + spring, diff: autumn + spring - n.norm }
    }).sort((a, b) => b.diff - a.diff),
    groups: groups.filter((g) => !g.archivedYear).map((g) => ({ id: g.id, name: g.name })),
    approval: await approval(ctx, 'workload'),
  }
}
async function openWorkload(ctx: Ctx) {
  only(ctx, 'deputy')
  if ((await approval(ctx, 'workload')).status === 'sent') conflict(ctx, ['Нагрузка на утверждении у директора', 'Жүктеме директордың бекітуінде', 'The workload is with the director'])
}
export async function saveWorkload(ctx: Ctx, input: { id?: string; subject: string; groupId: string; teacher: string; autumn: number; spring: number; plan: number }) {
  await openWorkload(ctx)
  const row = {
    subject: text(ctx, input.subject, ['Предмет', 'Пән', 'Subject'], { max: 160 }), teacher: text(ctx, input.teacher, ['Преподаватель', 'Оқытушы', 'Teacher'], { max: 80 }),
    groupId: ((await ctx.db.get('groups', String(input.groupId))) ?? missing(ctx)).id, autumn: whole(ctx, input.autumn, 0, 1000), spring: whole(ctx, input.spring, 0, 1000), plan: whole(ctx, input.plan, 0, 2000),
  }
  if (!(await ctx.db.list('teacherNorms', { teacher: row.teacher })).length) await ctx.db.insert('teacherNorms', { id: newId(), teacher: row.teacher, norm: 720 })
  await setApproval(ctx, 'workload', { status: 'draft', note: undefined })
  await audit(ctx, 'workload.save', 'workload', input.id ?? row.subject, `${row.teacher}, ${row.subject}: ${row.autumn} + ${row.spring}`)
  if (input.id) {
    if (!(await ctx.db.get('workload', input.id))) missing(ctx)
    return ctx.db.update('workload', input.id, row)
  }
  return ctx.db.insert('workload', { id: newId(), ...row })
}
export async function dropWorkload(ctx: Ctx, { id }: { id: string }) {
  await openWorkload(ctx)
  if (!(await ctx.db.get('workload', id))) missing(ctx)
  await ctx.db.remove('workload', id)
  await setApproval(ctx, 'workload', { status: 'draft', note: undefined })
  await audit(ctx, 'workload.remove', 'workload', id)
  return { id }
}
async function setApproval(ctx: Ctx, kind: ApprovalRow['kind'], patch: Partial<ApprovalRow>) {
  const full = { byName: ctx.actor.name, at: ctx.now.toISOString(), ...patch }
  const [a] = await ctx.db.list('approvals', { kind })
  return a ? ctx.db.update('approvals', a.id, full) : ctx.db.insert('approvals', { id: kind, kind, status: 'draft', ...full })
}
export async function sendApproval(ctx: Ctx, input: { kind: ApprovalRow['kind'] }) {
  only(ctx, 'deputy')
  const kind = oneOf(ctx, input.kind, ['workload', 'timetable'] as const)
  if (['sent', 'approved'].includes((await approval(ctx, kind)).status)) conflict(ctx, ['Уже отправлено', 'Жіберілген', 'Already sent'])
  await notify(ctx, await staff(ctx, 'director'), 'requests', 'Ждёт утверждения', kind === 'workload' ? 'Нагрузка преподавателей' : 'Расписание семестра', '/app/director')
  await audit(ctx, 'approval.send', 'approval', kind)
  return setApproval(ctx, kind, { status: 'sent', note: undefined })
}
export async function decideApproval(ctx: Ctx, input: { kind: ApprovalRow['kind']; ok: boolean; note?: string }) {
  only(ctx, 'director')
  const kind = oneOf(ctx, input.kind, ['workload', 'timetable'] as const)
  if ((await approval(ctx, kind)).status !== 'sent') conflict(ctx, ['Нет запроса на утверждение', 'Бекітуге сұрау жоқ', 'Nothing is waiting for approval'])
  const note = input.ok ? undefined : text(ctx, input.note, ['Причина', 'Себебі', 'Reason'], { min: 3, max: 500 })
  await notify(ctx, await staff(ctx, 'deputy'), 'requests', input.ok ? 'Утверждено директором' : 'Возвращено директором', note ?? (kind === 'workload' ? 'Нагрузка преподавателей' : 'Расписание семестра'), '/app/workload')
  await audit(ctx, `approval.${input.ok ? 'approve' : 'return'}`, 'approval', kind, note)
  return setApproval(ctx, kind, { status: input.ok ? 'approved' : 'returned', note })
}
export async function approvals(ctx: Ctx) {
  only(ctx, 'director', 'deputy')
  return [await approval(ctx, 'workload'), await approval(ctx, 'timetable')]
}

/* ---------------- director: everything except the contents of care records ---------------- */
/** A deputy's academic overview. Never expose financial or counselling records here. */
export async function deputyOverview(ctx: Ctx, input: { monday: string }) {
  only(ctx, 'deputy')
  const monday = mondayOf(day(ctx, input.monday))
  const todayDate = today(ctx)
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Almaty', hour: '2-digit', minute: '2-digit' }).format(ctx.now)
  const [groups, everyone, rooms, bookings, lessons, absences] = await Promise.all([
    activeGroups(ctx), ctx.db.list('students'), ctx.db.list('rooms'),
    ctx.db.list('roomBookings', { date: todayDate, status: ['pending', 'approved'] }),
    lessonsOf(ctx, todayDate, todayDate), ctx.db.list('teacherAbsences'),
  ])
  const ids = new Set(groups.map(g => g.id))
  const students = everyone.filter(s => ids.has(s.groupId))
  const avg = (values: number[]) => values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : null
  const stats = (list: typeof students) => ({
    students: list.length,
    average: avg(list.map(s=>s.average)),
    attendance: avg(list.map(s=>s.attendanceRate)),
    lowGrades: list.filter(s=>s.average<70).length,
    lowAttendance: list.filter(s=>100-s.attendanceRate>=15).length,
  })
  const roomStatus = rooms.map(r => {
    const lesson = lessons.find(l=>!l.cancelled && l.room===r.name && l.start<=time && time<l.end)
    const booking = bookings.find(b=>b.roomId===r.id && b.start<=time && time<b.end && b.status==='approved')
    const pending = bookings.find(b=>b.roomId===r.id && b.start<=time && time<b.end && b.status==='pending')
    const status = lesson || booking ? 'occupied' : time<r.opens || time>=r.closes ? 'closed' : pending ? 'pending' : 'free'
    return { id:r.id, name:r.name, status, detail:lesson ? `${lesson.groupName} · ${lesson.subject}` : undefined, until:lesson?.end ?? booking?.end ?? pending?.end }
  }).sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}))
  return {
    date: todayDate, time, monday,
    ...stats(students),
    groups: groups.map(g=>({id:g.id,name:g.name,...stats(students.filter(s=>s.groupId===g.id))})),
    rooms: roomStatus,
    absences: absences.filter(a=>a.from<=plusDays(monday,4)&&a.to>=monday).sort((a,b)=>a.from.localeCompare(b.from)),
  }
}

export async function summary(ctx: Ctx) {
  only(ctx, 'director')
  const [everyone, groups, tickets, money, care, exemptions, books, loans, applications] = await Promise.all([
    ctx.db.list('students'), activeGroups(ctx), ctx.db.list('tickets'), accounts(ctx), ctx.db.list('careRecords'), ctx.db.list('exemptions'), ctx.db.list('books'), ctx.db.list('loans'), ctx.db.list('applications'),
  ])
  const now = today(ctx)
  const students = everyone.filter((s) => groups.some((g) => g.id === s.groupId))
  const avg = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0)
  const open = tickets.filter((t) => t.status !== 'closed')
  const closed = tickets.filter((t) => t.closedAt)
  const month = (kind: string) => care.filter((c) => c.kind === kind && c.day.slice(0, 7) === now.slice(0, 7)).length
  return {
    students: students.length,
    lowGrades: students.filter(s => s.average < 70).length,
    courses: [...new Set(groups.map(g => g.course))].sort((a,b) => a-b).map(course => {
      const ids = new Set(groups.filter(g => g.course === course).map(g => g.id))
      const list = students.filter(s => ids.has(s.groupId))
      return { course, students: list.length, average: avg(list.map(s=>s.average)), lowGrades: list.filter(s=>s.average<70).length }
    }),
    average: avg(students.map((s) => s.average)),
    attendance: avg(students.map((s) => s.attendanceRate)),
    tickets: { open: open.length, old: open.filter((t) => daysBetween(t.createdAt.slice(0, 10), now) > 7).length, days: avg(closed.map((t) => daysBetween(t.createdAt.slice(0, 10), t.closedAt!.slice(0, 10)))) },
    debtors: money.filter((m) => m.debt > 0).length,
    debt: money.reduce((a, m) => a + m.debt, 0),
    groups: groups.map((g) => {
      const list = students.filter((s) => s.groupId === g.id)
      return { id: g.id, course: g.course, lowGrades: list.filter(s => s.average < 70).length, name: g.name, curator: g.curator, students: list.length, average: avg(list.map((s) => s.average)), attendance: avg(list.map((s) => s.attendanceRate)) }
    }).sort((a, b) => b.average - a.average),
    services: {
      psych: month('psych'), medical: month('medical'), exemptions: exemptions.filter((e) => e.from <= now && e.to >= now).length,
      books: loans.filter((l) => !l.returnedOn).length, titles: books.length, overdueBooks: loans.filter((l) => !l.returnedOn && l.dueOn < now).length,
      applications: applications.filter((a) => a.status === 'review').length,
    },
    approvals: await approvals(ctx),
  }
}

