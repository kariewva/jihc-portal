/** Journal, grades, attendance, announcements and the numbers of the administrator */
import type {
  AdminOverview, Announcement, AnnouncementCategory, AttendanceMarkRequest, AttendanceRecord, AttendanceStatus, AttendanceSummary, GradeTrendPoint, Group, JournalData, Semester, Student, Subject,
  SubjectGrades, WorkType,
} from '@/types'
import type { AnnouncementRow, AttendanceRow, Ctx, GradeRow, GroupRow, SlotRow, WorkKind, WorkRow } from '../db'
import {
  activeGroups, audit, conflict, day, daysBetween, forbid, groupBy, inTimetable, invalid, missing, mondayOf, myGroups, newId, notify, oneOf, only, optional, parentsOf, plusDays, say, self, text, today, whole, type Msg,
} from '../kit'
import { lessonsOf } from './college'

export const WORK_KINDS = ['lesson', 'quiz', 'homework', 'exam'] as const satisfies readonly WorkKind[]
const STATUSES = ['present', 'absent', 'late', 'excused'] as const satisfies readonly AttendanceStatus[]
const round = (n: number) => Math.round(n * 10) / 10

/* ---------------- semesters: September to mid-January, then to the end of August ---------------- */
interface Term { from: string; to: string; title: Msg }
function termOf(date: string): Term {
  const [y, m, d] = date.split('-').map(Number)
  const autumn = m >= 9 || (m === 1 && d <= 15)
  const start = m >= 9 ? y : y - 1
  const years = `${start}–${start + 1}`
  return autumn
    ? { from: `${start}-09-01`, to: `${start + 1}-01-15`, title: [`${years}, I семестр`, `${years}, I семестр`, `${years}, semester I`] }
    : { from: `${start + 1}-01-16`, to: `${start + 1}-08-31`, title: [`${years}, II семестр`, `${years}, II семестр`, `${years}, semester II`] }
}
/** sem-1 is always the semester that is on now, sem-0 the one before it */
function term(ctx: Ctx, id: unknown): Term {
  const now = termOf(today(ctx))
  return id === 'sem-0' ? termOf(plusDays(now.from, -1)) : now
}
export async function semesters(ctx: Ctx): Promise<Semester[]> {
  return ['sem-1', 'sem-0'].map((id) => ({ id, title: say(ctx, term(ctx, id).title), current: id === 'sem-1' }))
}
const within = (t: Term) => (r: { date: string }) => r.date >= t.from && r.date <= t.to

/* ---------------- the teacher's own groups and subjects come from the timetable ---------------- */
async function mySlots(ctx: Ctx): Promise<SlotRow[]> {
  only(ctx, 'teacher')
  const me = (await ctx.db.get('users', ctx.actor.id)) ?? missing(ctx)
  return ctx.db.list('slots', { teacher: inTimetable(me) })
}
async function shown(ctx: Ctx, list: GroupRow[]): Promise<Group[]> {
  const [students, users] = await Promise.all([ctx.db.list('students'), ctx.db.list('users', { role: 'tutor' })])
  const person = (id?: string) => {
    const u = users.find((x) => x.id === id)
    return u && { id: u.id, name: `${u.lastName} ${u.firstName[0]}.` }
  }
  return list
    .map((g) => {
      const male = person(g.tutorMaleId)
      const female = person(g.tutorFemaleId)
      return {
        id: g.id, name: g.name, course: g.course, specialty: g.specialty, studentsCount: students.filter((s) => s.groupId === g.id).length, curator: g.curator, tutors: male && female ? { male, female } : undefined,
        tutorId: (female ?? male)?.id, tutor: (female ?? male)?.name,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
function subjectsOf(slots: SlotRow[], groups: GroupRow[]): Subject[] {
  return [...groupBy(slots, (s) => s.subjectId).values()]
    .map((list) => {
      const names = [...new Set(list.map((s) => s.groupName))]
      return {
        id: list[0].subjectId, name: list[0].subject, teacher: [...new Set(list.map((s) => s.teacher))].join(', '), hoursPerWeek: Math.max(...names.map((n) => list.filter((s) => s.groupName === n).length)) * 2,
        groupIds: groups.filter((g) => names.includes(g.name)).map((g) => g.id),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
}
export async function teacherGroups(ctx: Ctx) {
  const names = new Set((await mySlots(ctx)).map((s) => s.groupName))
  return shown(ctx, (await activeGroups(ctx)).filter((g) => names.has(g.name)))
}
export async function teacherSubjects(ctx: Ctx) {
  return subjectsOf(await mySlots(ctx), await activeGroups(ctx))
}
export async function allGroups(ctx: Ctx) {
  only(ctx, 'admin', 'office', 'deputy', 'director')
  return shown(ctx, await activeGroups(ctx))
}
export async function allSubjects(ctx: Ctx) {
  only(ctx, 'admin', 'office', 'deputy', 'director')
  return subjectsOf(await ctx.db.list('slots'), await activeGroups(ctx))
}
export async function tutorGroups(ctx: Ctx) {
  only(ctx, 'tutor')
  return shown(ctx, await myGroups(ctx))
}
/** a joint evening may invite any group, but only a tutor who has a group can start one */
export async function bookingGroups(ctx: Ctx) {
  only(ctx, 'tutor')
  return (await myGroups(ctx)).length ? shown(ctx, await activeGroups(ctx)) : []
}
/** names and marks only: phones and documents have their own screens and rights */
export async function groupStudents(ctx: Ctx, { id }: { id: string }): Promise<Student[]> {
  const g = (await activeGroups(ctx)).find((x) => x.id === id) ?? missing(ctx)
  if (ctx.actor.role === 'teacher') {
    if (g.curatorId !== ctx.actor.id && !(await mySlots(ctx)).some((s) => s.groupName === g.name)) forbid(ctx)
  } else if (ctx.actor.role === 'tutor') {
    if (!(await myGroups(ctx)).some((x) => x.id === id)) forbid(ctx)
  } else only(ctx, 'admin', 'office', 'deputy', 'director')
  const [students, users] = await Promise.all([ctx.db.list('students', { groupId: id }), ctx.db.list('users', { role: 'student' })])
  return students
    .filter(s => ctx.actor.role !== 'tutor' || (!!ctx.actor.gender && s.gender === ctx.actor.gender))
    .map((s) => ({ id: s.id, fullName: s.fullName, gender: s.gender, groupId: s.groupId, email: users.find((u) => u.id === s.userId)?.email ?? '', average: s.average, attendanceRate: s.attendanceRate }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
}

/* ---------------- journal ---------------- */
/** The group and the subject this teacher leads. A substitute gets in only on the days of the substitution. */
async function lead(ctx: Ctx, groupId: unknown, subjectId: unknown, date?: string) {
  only(ctx, 'teacher')
  const g = (await activeGroups(ctx)).find((x) => x.id === groupId) ?? missing(ctx)
  const own = (await mySlots(ctx)).find((s) => s.groupName === g.name && s.subjectId === subjectId)
  if (own) return { g, subject: own.subject }
  const me = (await ctx.db.get('users', ctx.actor.id)) ?? missing(ctx)
  const replaced = date ? (await lessonsOf(ctx, date, date, g.name)).find((l) => l.subjectId === subjectId && l.teacher === inTimetable(me)) : undefined
  return replaced ? { g, subject: replaced.subject } : forbid(ctx)
}
const weighted = (list: { value: number; weight: number }[]) => (list.length ? round(list.reduce((a, x) => a + x.value * x.weight, 0) / list.reduce((a, x) => a + x.weight, 0)) : 0)
const workAt = (works: WorkRow[], r: Pick<GradeRow, 'groupId' | 'subjectId' | 'date'>) => works.find((w) => w.groupId === r.groupId && w.subjectId === r.subjectId && w.date === r.date)

/** every lesson of the semester up to today, with the grades, the weights of works and the history of corrections */
export async function journal(ctx: Ctx, input: { groupId: string; subjectId: string }): Promise<JournalData> {
  const { g } = await lead(ctx, input.groupId, input.subjectId)
  const t = term(ctx, 'sem-1')
  const where = { groupId: g.id, subjectId: input.subjectId }
  const [slots, off, students, grades, works, changes] = await Promise.all([
    ctx.db.list('slots', { groupName: g.name, subjectId: input.subjectId }), ctx.db.list('lessonChanges', { groupName: g.name, kind: 'cancel' }), ctx.db.list('students', { groupId: g.id }),
    ctx.db.list('grades', where), ctx.db.list('works', where), ctx.db.list('gradeChanges', where),
  ])
  const current = grades.filter(within(t))
  const dates = new Set([...current, ...works.filter(within(t))].map((x) => x.date))
  for (let d = t.from; d <= today(ctx); d = plusDays(d, 1)) {
    const weekday = daysBetween(mondayOf(d), d)
    if (slots.some((s) => s.weekday === weekday && !off.some((c) => c.date === d && c.pair === s.pair))) dates.add(d)
  }
  const list = [...dates].sort()
  const weight = (date: string) => works.find((w) => w.date === date)?.weight ?? 1
  const history: NonNullable<JournalData['changes']> = {}
  for (const c of changes.sort((a, b) => b.at.localeCompare(a.at))) (history[JSON.stringify([c.studentId, c.date])] ??= []).push({ before: c.before ?? null, score: c.score, reason: c.reason ?? '', at: c.at })
  return {
    groupId: g.id, subjectId: input.subjectId, dates: list,
    rows: students
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
      .map((s) => {
        const own = current.filter((x) => x.studentId === s.id)
        return { studentId: s.id, fullName: s.fullName, grades: list.map((d) => own.find((x) => x.date === d)?.value ?? null), average: weighted(own.map((x) => ({ value: x.value, weight: weight(x.date) }))) }
      }),
    works: Object.fromEntries(works.map((w) => [w.date, { kind: w.kind, weight: w.weight }])),
    changes: history,
  }
}

/** the averages other screens read; kept in the student's record */
export async function recount(ctx: Ctx, studentIds: string[], what: 'grades' | 'attendance') {
  const t = term(ctx, 'sem-1')
  const [grades, works, marks] = await Promise.all([
    what === 'grades' ? ctx.db.list('grades', { studentId: studentIds }) : [], what === 'grades' ? ctx.db.list('works') : [], what === 'attendance' ? ctx.db.list('attendance', { studentId: studentIds }) : [],
  ])
  for (const id of studentIds) {
    if (what === 'attendance') {
      const own = marks.filter((m) => m.studentId === id && within(t)(m))
      if (own.length) await ctx.db.update('students', id, { attendanceRate: Math.round(summarize(own).rate) })
    } else {
      const subjects = averages(grades.filter((x) => x.studentId === id && within(t)(x)), works)
      if (subjects.length) await ctx.db.update('students', id, { average: Math.round(subjects.reduce((a, x) => a + x, 0) / subjects.length) })
    }
  }
}
const averages = (grades: GradeRow[], works: WorkRow[]) => [...groupBy(grades, (x) => x.subjectId).values()].map((list) => weighted(list.map((x) => ({ value: x.value, weight: workAt(works, x)?.weight ?? 1 }))))

/** Read-only academic facts for an already authorized curator roster. */
export async function curatorAcademic(ctx: Ctx, studentIds: string[], groupIds: string[]) {
  const t = term(ctx, 'sem-1')
  const date = today(ctx)
  if (!studentIds.length || !groupIds.length) return new Map<string, { subjectAverages: number[]; marks: { pair: number; subjectId: string; status: AttendanceStatus }[] }>()
  const [grades, works, marks] = await Promise.all([
    ctx.db.list('grades', { studentId: studentIds, groupId: groupIds }),
    ctx.db.list('works', { groupId: groupIds }),
    ctx.db.list('attendance', { studentId: studentIds, groupId: groupIds, date }),
  ])
  const byStudent = groupBy(grades.filter(g => within(t)(g) && g.date <= date), g => g.studentId)
  const daily = groupBy(marks, m => m.studentId)
  return new Map(studentIds.map(id => [id, {
    subjectAverages: averages(byStudent.get(id) ?? [], works),
    marks: (daily.get(id) ?? []).map(({ pair, subjectId, status }) => ({ pair, subjectId, status })),
  }]))
}


export async function saveGrade(ctx: Ctx, input: { groupId: string; subjectId: string; studentId: string; date: string; score: number; reason?: string }) {
  const date = day(ctx, input.date)
  if (date > today(ctx)) invalid(ctx, ['Урок ещё не прошёл', 'Сабақ әлі өткен жоқ', 'The lesson has not taken place yet'])
  if (!within(term(ctx, 'sem-1'))({ date })) invalid(ctx, ['Семестр уже закрыт', 'Семестр жабылған', 'That semester is closed'])
  const { g, subject } = await lead(ctx, input.groupId, input.subjectId, date)
  const score = whole(ctx, input.score, 0, 100)
  const s = (await ctx.db.get('students', String(input.studentId))) ?? missing(ctx)
  if (s.groupId !== g.id) missing(ctx)
  const [old] = await ctx.db.list('grades', { studentId: s.id, subjectId: input.subjectId, date })
  if (old?.value === score) conflict(ctx, ['Такая оценка уже стоит', 'Мұндай баға қойылған', 'That grade is already there'])
  const reason = old ? text(ctx, input.reason, ['Причина исправления', 'Түзету себебі', 'Reason for the correction'], { max: 250 }) : undefined
  if (!old && !(await lessonsOf(ctx, date, date, g.name)).some((l) => l.subjectId === input.subjectId && !l.cancelled)) invalid(ctx, ['В этот день урока нет', 'Бұл күні сабақ жоқ', 'There is no lesson that day'])
  if (old) await ctx.db.update('grades', old.id, { value: score, teacher: ctx.actor.name })
  else await ctx.db.insert('grades', { id: newId(), studentId: s.id, groupId: g.id, subjectId: input.subjectId, subject, date, value: score, teacher: ctx.actor.name })
  await ctx.db.insert('gradeChanges', { id: newId(), studentId: s.id, groupId: g.id, subjectId: input.subjectId, date, before: old?.value, score, reason, byName: ctx.actor.name, at: ctx.now.toISOString() })
  if (old) await audit(ctx, 'grade.change', 'student', s.id, `${s.fullName}, ${subject}, ${date}: ${old.value} → ${score}. ${reason}`)
  await recount(ctx, [s.id], 'grades')
  await notify(ctx, [s.userId], 'study', 'Новая оценка', `${subject}: ${score}/100`, `/app/grades?subject=${encodeURIComponent(input.subjectId)}`)
}
/** the kind and the weight of a work hold for the whole group */
export async function saveWork(ctx: Ctx, input: { groupId: string; subjectId: string; date: string; kind: WorkKind; weight: number }) {
  const date = day(ctx, input.date)
  const { g } = await lead(ctx, input.groupId, input.subjectId, date)
  if (!within(term(ctx, 'sem-1'))({ date })) invalid(ctx, ['Семестр уже закрыт', 'Семестр жабылған', 'That semester is closed'])
  const values = { kind: oneOf(ctx, input.kind, WORK_KINDS), weight: whole(ctx, input.weight, 1, 10) }
  const [old] = await ctx.db.list('works', { groupId: g.id, subjectId: input.subjectId, date })
  if (old) await ctx.db.update('works', old.id, values)
  else await ctx.db.insert('works', { id: newId(), groupId: g.id, subjectId: input.subjectId, date, ...values })
  await recount(ctx, (await ctx.db.list('students', { groupId: g.id })).map((s) => s.id), 'grades')
}

/* ---------------- attendance ---------------- */
export function summarize(list: { status: AttendanceStatus }[]): AttendanceSummary {
  const s = { total: list.length, present: 0, absent: 0, late: 0, excused: 0 }
  for (const x of list) s[x.status]++
  return { ...s, rate: s.total ? round(((s.present + s.late) / s.total) * 100) : 100 }
}
export async function lessonMarks(ctx: Ctx, input: { groupId: string; subjectId: string }) {
  const { g } = await lead(ctx, input.groupId, input.subjectId)
  const rows = await ctx.db.list('attendance', { groupId: g.id, subjectId: input.subjectId })
  return [...groupBy(rows, (r) => `${r.date}|${r.pair}`).values()]
    .map((list) => ({ date: list[0].date, pair: list[0].pair, marks: Object.fromEntries(list.map((r) => [r.studentId, r.status])) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.pair - b.pair)
}
export async function saveAttendance(ctx: Ctx, input: AttendanceMarkRequest) {
  const date = day(ctx, input.date)
  if (date > today(ctx)) invalid(ctx, ['Урок ещё не прошёл', 'Сабақ әлі өткен жоқ', 'The lesson has not taken place yet'])
  const { g, subject } = await lead(ctx, input.groupId, input.subjectId, date)
  const pair = whole(ctx, input.pair, 1, 6)
  // a wrong pair would write over the marks of another teacher
  if (!(await lessonsOf(ctx, date, date, g.name)).some((l) => l.pair === pair && l.subjectId === input.subjectId && !l.cancelled)) {
    invalid(ctx, ['По расписанию этого урока нет: проверьте дату и пару', 'Кестеде бұл сабақ жоқ: күні мен жұбын тексеріңіз', 'This lesson is not in the timetable: check the date and the period'])
  }
  if (!Array.isArray(input.marks) || !input.marks.length) invalid(ctx, ['Отметьте студентов', 'Студенттерді белгілеңіз', 'Mark the students'])
  const [students, before, excuses] = await Promise.all([ctx.db.list('students', { groupId: g.id }), ctx.db.list('attendance', { groupId: g.id, date, pair }), ctx.db.list('excuses', { status: 'accepted' })])
  const seen = new Set<string>()
  for (const m of input.marks) {
    const s = students.find((x) => x.id === m?.studentId) ?? missing(ctx)
    if (seen.has(s.id)) continue
    seen.add(s.id)
    const marked = oneOf(ctx, m.status, STATUSES)
    // the curator has already accepted the reason for this day
    const status = marked === 'absent' && excuses.some((e) => e.studentId === s.id && e.from <= date && e.to >= date) ? 'excused' : marked
    const old = before.find((x) => x.studentId === s.id)
    if (old?.status === status) continue
    const values = { status, note: optional(m.note, 200), teacher: ctx.actor.name }
    if (old) await ctx.db.update('attendance', old.id, values)
    else await ctx.db.insert('attendance', { id: newId(), studentId: s.id, groupId: g.id, subjectId: input.subjectId, subject, date, pair, ...values })
    if (status === 'absent' || status === 'late') {
      const title = status === 'absent' ? 'Отмечен пропуск' : 'Отмечено опоздание'
      await notify(ctx, [s.userId], 'study', title, `${date}, ${pair} пара: ${subject}`, '/app/attendance')
      if (status === 'absent') await notify(ctx, await parentsOf(ctx, s.id), 'study', title, `${date}, ${pair} пара: ${subject}`, '/app/family')
    }
  }
  await recount(ctx, [...seen], 'attendance')
}
/** an accepted reason turns the absences of those days into excused ones */
export async function excuseDays(ctx: Ctx, studentId: string, from: string, to: string) {
  const rows = (await ctx.db.list('attendance', { studentId, status: 'absent' })).filter((r) => r.date >= from && r.date <= to)
  for (const r of rows) await ctx.db.update('attendance', r.id, { status: 'excused' })
  if (rows.length) await recount(ctx, [studentId], 'attendance')
}

/* ---------------- the student's own study ---------------- */
const WORK_TITLES: Record<WorkKind, { type: WorkType; title: Msg }> = {
  lesson: { type: 'current', title: ['Работа на занятии', 'Сабақтағы жұмыс', 'Classwork'] }, quiz: { type: 'quiz', title: ['Тест', 'Тест', 'Quiz'] }, homework: { type: 'homework', title: ['Домашняя работа', 'Үй жұмысы', 'Homework'] },
  exam: { type: 'exam', title: ['Экзамен', 'Емтихан', 'Exam'] },
}
async function myStudy(ctx: Ctx, semesterId: unknown) {
  const s = await self(ctx)
  const t = term(ctx, semesterId)
  const [grades, works, slots, g] = await Promise.all([ctx.db.list('grades', { studentId: s.id }), ctx.db.list('works'), ctx.db.list('slots'), ctx.db.get('groups', s.groupId)])
  return { t, works, slots: slots.filter((x) => x.groupName === g?.name), grades: grades.filter(within(t)).sort((a, b) => a.date.localeCompare(b.date)) }
}
export async function myGrades(ctx: Ctx, { semesterId }: { semesterId?: string }): Promise<SubjectGrades[]> {
  const { grades, works, slots } = await myStudy(ctx, semesterId)
  return [...groupBy(grades, (x) => x.subjectId).entries()]
    .map(([subjectId, list]) => ({
      subjectId, subject: list[0].subject, teacher: slots.find((x) => x.subjectId === subjectId)?.teacher ?? list.at(-1)!.teacher, average: averages(list, works)[0],
      entries: list.map((x) => {
        const w = WORK_TITLES[workAt(works, x)?.kind ?? 'lesson']
        return { id: x.id, subjectId, date: x.date, value: x.value, maxValue: 100, workType: w.type, title: say(ctx, w.title), teacher: x.teacher }
      }),
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject, 'ru'))
}
/** the average at the end of each week; the last ten weeks that had grades */
export async function gradeTrend(ctx: Ctx, { semesterId }: { semesterId?: string }): Promise<GradeTrendPoint[]> {
  const { t, grades, works } = await myStudy(ctx, semesterId)
  const start = mondayOf(t.from)
  const weekOf = (d: string) => Math.floor(daysBetween(start, d) / 7) + 1
  return [...new Set(grades.map((x) => weekOf(x.date)))].slice(-10).map((n) => {
    const list = averages(grades.filter((x) => weekOf(x.date) <= n), works)
    return { label: say(ctx, [`${n} нед.`, `${n} апта`, `Wk ${n}`]), average: round(list.reduce((a, x) => a + x, 0) / list.length) }
  })
}
async function myMarks(ctx: Ctx, q: { from?: string; to?: string }): Promise<AttendanceRow[]> {
  const s = await self(ctx)
  const from = q.from ? day(ctx, q.from) : term(ctx, 'sem-1').from
  const to = q.to ? day(ctx, q.to) : today(ctx)
  return (await ctx.db.list('attendance', { studentId: s.id })).filter((r) => r.date >= from && r.date <= to)
}
export async function myAttendance(ctx: Ctx, q: { from?: string; to?: string }): Promise<AttendanceRecord[]> {
  return (await myMarks(ctx, q)).map(({ id, date, pair, subject, teacher, status, note }) => ({ id, date, pair, subject, teacher, status, note })).sort((a, b) => b.date.localeCompare(a.date) || a.pair - b.pair)
}
export const myAttendanceSummary = async (ctx: Ctx, q: { from?: string; to?: string }) => summarize(await myMarks(ctx, q))

/* ---------------- announcements ---------------- */
/** the form sends the audience in the language of the author */
const AUDIENCES: Msg[] = [['Все', 'Барлығы', 'Everyone'], ['Все студенты', 'Барлық студенттер', 'All students'], ['Преподаватели', 'Оқытушылар', 'Teachers']]
const [EVERYONE, STUDENTS, TEACHERS] = AUDIENCES.map((a) => a[0])
const NEWS = ['important', 'academic', 'group'] as const satisfies readonly AnnouncementCategory[]
const announcement = (ctx: Ctx, a: AnnouncementRow): Announcement => {
  const known = AUDIENCES.find((x) => x[0] === a.audience)
  return {
    id: a.id, title: a.title, excerpt: a.body.length > 160 ? `${a.body.slice(0, 160).trimEnd()}…` : a.body, body: a.body, category: a.category, pinned: a.pinned, author: { name: a.authorName, position: a.authorPosition }, publishedAt: a.publishedAt,
    audience: known ? say(ctx, known) : a.audience,
  }
}
async function readable(ctx: Ctx): Promise<AnnouncementRow[]> {
  const all = await ctx.db.list('announcements')
  const { role } = ctx.actor
  if (!['student', 'parent', 'applicant', 'tutor'].includes(role)) return all
  const open = [EVERYONE]
  if (role !== 'applicant') open.push(STUDENTS)
  if (role === 'student') open.push((await ctx.db.get('groups', (await self(ctx)).groupId))?.name ?? '')
  if (role === 'tutor') open.push(...(await myGroups(ctx)).map((g) => g.name))
  if (role === 'parent') {
    for (const l of await ctx.db.list('parentLinks', { parentId: ctx.actor.id })) {
      const s = await ctx.db.get('students', l.studentId)
      open.push((s && (await ctx.db.get('groups', s.groupId))?.name) ?? '')
    }
  }
  return all.filter((a) => open.includes(a.audience) || a.authorId === ctx.actor.id)
}
export async function announcements(ctx: Ctx, q: { category?: string; search?: string }) {
  const s = optional(q.search, 100)?.toLowerCase()
  return (await readable(ctx))
    .filter((a) => !q.category || q.category === 'all' || a.category === q.category)
    .filter((a) => !s || `${a.title}\n${a.body}`.toLowerCase().includes(s))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt))
    .map((a) => announcement(ctx, a))
}
export async function oneAnnouncement(ctx: Ctx, { id }: { id: string }) {
  return announcement(ctx, (await readable(ctx)).find((a) => a.id === id) ?? missing(ctx))
}
export async function createAnnouncement(ctx: Ctx, input: Pick<Announcement, 'title' | 'body' | 'category' | 'audience' | 'pinned'>) {
  only(ctx, 'teacher', 'tutor', 'admin', 'deputy', 'director')
  if (['deputy', 'director'].includes(ctx.actor.role) && !['academic','important'].includes(input.category)) forbid(ctx)
  const groups = await activeGroups(ctx)
  const audience = AUDIENCES.find((a) => a.includes(input.audience))?.[0] ?? groups.find((g) => g.name === input.audience)?.name ?? invalid(ctx, ['Выберите, кому адресовано объявление', 'Хабарландыру кімге арналғанын таңдаңыз', 'Choose who the announcement is for'])
  if (ctx.actor.role === 'tutor' && !(await myGroups(ctx)).some((g) => g.name === audience)) forbid(ctx)
  const u = await ctx.db.get('users', ctx.actor.id)
  const row = await ctx.db.insert('announcements', {
    id: newId(), title: text(ctx, input.title, ['Заголовок', 'Тақырып', 'Title'], { max: 200 }), body: text(ctx, input.body, ['Текст', 'Мәтін', 'Text'], { max: 10000 }), category: oneOf(ctx, input.category, NEWS), pinned: input.pinned === true, audience,
    authorId: ctx.actor.id, authorName: ctx.actor.name, authorPosition: u?.position ?? '', publishedAt: ctx.now.toISOString(),
  })
  const group = groups.find((g) => g.name === audience)
  if (['deputy', 'director'].includes(ctx.actor.role)) {
    const active = new Set(groups.map(g=>g.id))
    const students = audience===TEACHERS ? [] : (await ctx.db.list('students', group ? {groupId:group.id} : {})).filter(s=>active.has(s.groupId))
    const teachers = audience===TEACHERS || audience===EVERYONE ? await ctx.db.list('users',{role:'teacher'}) : []
    await notify(ctx, [...students.map(s=>s.userId),...teachers.map(t=>t.id)], 'study', 'Новое учебное объявление', row.title, `/app/announcements?id=${row.id}`)
  } else if (group || (row.category === 'important' && audience !== TEACHERS)) {
    const students = await ctx.db.list('students', group ? { groupId: group.id } : {})
    await notify(ctx, students.map((s) => s.userId), 'study', 'Новое объявление', row.title, `/app/announcements?id=${row.id}`)
  }
  return announcement(ctx, row)
}

/* ---------------- numbers of the administrator ---------------- */
export async function adminOverview(ctx: Ctx): Promise<AdminOverview> {
  only(ctx, 'admin')
  const [groups, students, users, slots, visits] = await Promise.all([activeGroups(ctx), ctx.db.list('students'), ctx.db.list('users', { role: 'teacher' }), ctx.db.list('slots'), ctx.db.list('visits', { date: today(ctx) })])
  const ids = new Set(groups.map((g) => g.id))
  return { students: students.filter((s) => ids.has(s.groupId)).length, teachers: new Set([...slots.map((s) => s.teacher), ...users.map(inTimetable)]).size, groups: groups.length, subjects: new Set(slots.map((s) => s.subjectId)).size, activeToday: new Set(visits.map(v => v.userId)).size }
}
/** Unique portal visitors per day over the last seven days, including all roles. */
export async function adminActivity(ctx: Ctx) {
  only(ctx, 'admin')
  const days = Array.from({ length: 7 }, (_, i) => plusDays(today(ctx), i - 6))
  const [visits, users] = await Promise.all([ctx.db.list('visits', { date: days }), ctx.db.list('users')])
  const role = new Map(users.map((u) => [u.id, u.role]))
  return days.map((date) => {
    const ids = [...new Set(visits.filter(v => v.date === date).map(v=>v.userId))]
    const students = ids.filter(id => role.get(id) === 'student').length
    const teachers = ids.filter(id => role.get(id) === 'teacher').length
    return { date, students, teachers, others: ids.length-students-teachers, total: ids.length }
  })
}
export async function groupPerformance(ctx: Ctx) {
  only(ctx, 'admin')
  const [groups, students] = await Promise.all([activeGroups(ctx), ctx.db.list('students')])
  return groups.map((g) => {
    const list = students.filter((s) => s.groupId === g.id)
    const avg = (k: 'average' | 'attendanceRate') => (list.length ? Math.round(list.reduce((a, s) => a + s[k], 0) / list.length) : 0)
    return { group: g.name, average: avg('average'), attendance: avg('attendanceRate') }
  }).sort((a, b) => a.group.localeCompare(b.group))
}

