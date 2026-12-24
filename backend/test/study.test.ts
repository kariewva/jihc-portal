import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Actor, Ctx, Store } from '@/core/db'
import { plusDays } from '@/core/kit'
import { routes, type OpInput, type OpName, type OpResult } from '@/core/routes'
import { DEMO_STUDENT } from '@/core/seed'
import { buildFullSeed } from '@/core/seedStudy'
import { local, type Database } from '../src/database.ts'
import { pgStore } from '../src/pgStore.ts'
import { seedDemo } from '../src/seeding.ts'

const now = new Date('2026-12-23T05:35:00Z') // Wednesday, 10:35 in Taraz
const key = randomBytes(32)
let db: Database
let store: Store
beforeAll(async () => {
  db = await local()
  await seedDemo(db, key, buildFullSeed(now))
  store = pgStore(db.sql, key)
}, 60000)
afterAll(() => db.close())

async function as<K extends OpName>(id: string, op: K, input: OpInput<K> | object = {}, at = now): Promise<OpResult<K>> {
  const u = (await store.get('users', id))!
  const actor: Actor = { id, role: u.role, name: `${u.lastName} ${u.firstName[0]}.`, gender: u.gender, permissions: u.permissions }
  return (routes[op].run as (c: Ctx, i: unknown) => Promise<OpResult<K>>)({ db: store, now: at, locale: 'ru', actor }, input)
}
const status = (p: Promise<unknown>) => p.then(() => 200, (e: { status?: number }) => e.status ?? String(e))
const student = 'u-st-001'
const teacher = 'u-tc-001'
const tutorM = 'u-tu-ali'
const tutorF = 'u-tu-ahm'
const adminId = async () => (await store.list('users', { role: 'admin' }))[0].id

describe('journal', () => {
  it('shows the teacher their own groups and subjects, and nobody else’s', async () => {
    const groups = await as(teacher, 'teacherGroups')
    const subjects = await as(teacher, 'teacherSubjects')
    expect(groups.map((g) => g.name)).toContain('3F-1')
    expect(subjects.length).toBeGreaterThan(0)
    const j = await as(teacher, 'journal', { groupId: 'g-p221', subjectId: 's-web' })
    expect(j.rows).toHaveLength(24)
    expect(j.dates).toEqual([...j.dates].sort())
    expect(await status(as(teacher, 'journal', { groupId: 'g-p221', subjectId: 's-math' }))).toBe(403)
    expect(await status(as(student, 'journal', { groupId: 'g-p221', subjectId: 's-web' }))).toBe(403)
  })
  it('a new grade reaches the student, a correction needs a reason and stays in the history', async () => {
    const at = { groupId: 'g-p221', subjectId: 's-web' }
    const j = await as(teacher, 'journal', at)
    const row = j.rows.find((r) => r.studentId === DEMO_STUDENT)!
    const empty = j.dates[row.grades.lastIndexOf(null)]
    await as(teacher, 'saveGrade', { ...at, studentId: DEMO_STUDENT, date: empty, score: 100 })
    expect(await status(as(teacher, 'saveGrade', { ...at, studentId: DEMO_STUDENT, date: empty, score: 90 }))).toBe(422)
    await as(teacher, 'saveGrade', { ...at, studentId: DEMO_STUDENT, date: empty, score: 90, reason: 'Ошибка ввода' }, new Date(now.getTime() + 60000))
    const web = (await as(student, 'myGrades', {})).find((s) => s.subjectId === 's-web')!
    expect(web.entries.find((e) => e.date === empty)!.value).toBe(90)
    const after = await as(teacher, 'journal', at)
    expect(after.changes![JSON.stringify([DEMO_STUDENT, empty])].map((c) => [c.before, c.score])).toEqual([[100, 90], [null, 100]])
    expect(after.rows.find((r) => r.studentId === DEMO_STUDENT)!.average).toBe(web.average)
    expect((await as(student, 'notices')).some((n) => n.title === 'Новая оценка')).toBe(true)
    expect(await status(as(teacher, 'saveGrade', { ...at, studentId: DEMO_STUDENT, date: plusDays('2026-12-23', 5), score: 90 }))).toBe(422)
    expect(await status(as(teacher, 'saveGrade', { ...at, studentId: 'g-p222-st-1', date: empty, score: 90 }))).toBe(404)
  })
  it('the weight of a work changes the average of the group', async () => {
    const at = { groupId: 'g-p221', subjectId: 's-web' }
    const before = await as(teacher, 'journal', at)
    const i = before.dates.findLastIndex((_, k) => before.rows.filter((r) => r.grades[k] !== null).length > 5)
    await as(teacher, 'saveWork', { ...at, date: before.dates[i], kind: 'exam', weight: 10 })
    const after = await as(teacher, 'journal', at)
    const r = after.rows.find((x) => x.grades[i] !== null)!
    const marks = r.grades.flatMap((g, k) => (g === null ? [] : [{ g, w: k === i ? 10 : 1 }]))
    expect(r.average).toBeCloseTo(marks.reduce((a, x) => a + x.g * x.w, 0) / marks.reduce((a, x) => a + x.w, 0), 1)
    expect((await as(student, 'gradeTrend')).length).toBeGreaterThan(3)
  })
  it('marks only a lesson of the timetable; the accepted reason makes the absence excused', async () => {
    const lessons = (await as(teacher, 'mySchedule', { from: '2026-12-14', to: '2026-12-23' })).filter((l) => l.groupName === '3F-1' && !l.cancelled)
    const l = lessons.at(-1)!
    const at = { groupId: 'g-p221', subjectId: l.subjectId, date: l.date, pair: l.pair }
    const wrong = [1, 2, 3, 4, 5, 6].find((p) => !lessons.some((x) => x.date === l.date && x.pair === p))!
    expect(await status(as(teacher, 'saveAttendance', { ...at, pair: wrong, marks: [{ studentId: DEMO_STUDENT, status: 'absent' }] }))).toBe(422)
    await as(teacher, 'saveAttendance', { ...at, marks: [{ studentId: DEMO_STUDENT, status: 'late' }] })
    await as(teacher, 'saveAttendance', { ...at, marks: [{ studentId: DEMO_STUDENT, status: 'absent' }] })
    const mark = async () => (await as(student, 'myAttendance', { from: l.date, to: l.date })).find((a) => a.pair === l.pair)!.status
    expect(await mark()).toBe('absent')
    const parent = (await store.list('parentLinks', { studentId: DEMO_STUDENT }))[0].parentId
    expect((await as(parent, 'notices')).some((n) => n.title === 'Отмечен пропуск')).toBe(true)
    await store.insert('excuses', { id: 'ex-t', studentId: DEMO_STUDENT, from: l.date, to: l.date, reason: 'Врач', status: 'pending', authorId: parent, createdAt: now.toISOString() })
    await as(teacher, 'decideExcuse', { id: 'ex-t', ok: true })
    expect(await mark()).toBe('excused')
    const s = await as(student, 'myAttendanceSummary')
    expect(s.total).toBe(s.present + s.absent + s.late + s.excused)
  })
})

describe('announcements', () => {
  it('an announcement for one group is read by that group only', async () => {
    const id = await adminId()
    const a = await as(id, 'createAnnouncement', { title: 'Для 3F-2', body: 'Завтра собрание группы в 15:00.', category: 'group', audience: '3F-2', pinned: false })
    expect((await as(student, 'announcements')).some((x) => x.id === a.id)).toBe(false)
    expect(await status(as(student, 'oneAnnouncement', { id: a.id }))).toBe(404)
    expect(await status(as(student, 'createAnnouncement', { title: 'x', body: 'x', category: 'group', audience: '3F-1', pinned: false }))).toBe(403)
    const all = await as(id, 'createAnnouncement', { title: 'Всем', body: 'Общее объявление колледжа.', category: 'important', audience: 'All students', pinned: false })
    expect((await as(student, 'announcements', { search: 'общее' })).map((x) => x.id)).toEqual([all.id])
  })
})

describe('evenings', () => {
  const slot = { date: '2026-12-29', start: '21:00', end: '22:00' }
  it('two groups: the second tutor answers; one space and one group are never taken twice', async () => {
    const b = await as(tutorM, 'bookSpace', { spaceId: 'sp-coffee', ...slot, groupIds: ['g-is231', 'g-p222'], activity: 'tea' })
    expect(b.groupNames).toEqual(['3F-2', '2D-1'])
    expect(b.guest).toMatchObject({ groupName: '2D-1', status: 'pending' })
    expect(await status(as(tutorF, 'bookSpace', { spaceId: 'sp-coffee', ...slot, groupIds: ['g-p221'], activity: 'tea' }))).toBe(409)
    expect(await status(as(tutorM, 'planActivity', { groupId: 'g-p222', ...slot, activity: 'free', place: 'classroom' }))).toBe(409)
    expect(await status(as(tutorF, 'acceptInvitation', { id: b.id }))).toBe(403)
    const guest = b.guest!.tutorId!
    expect((await as(guest, 'invitations')).map((x) => x.id)).toContain(b.id)
    expect((await as(guest, 'declineInvitation', { id: b.id })).groupNames).toEqual(['3F-2'])
    expect((await as(tutorM, 'notices')).some((n) => n.title === 'Приглашение отклонено')).toBe(true)
  })
  it('the other dormitory is closed, and a plan takes its booking along', async () => {
    expect((await as(tutorF, 'spaces')).some((s) => s.gender === 'male')).toBe(false)
    expect(await status(as(tutorF, 'bookSpace', { spaceId: 'sp-b-game', ...slot, groupIds: ['g-p221'], activity: 'tea' }))).toBe(404)
    const p = await as(tutorF, 'planActivity', { groupId: 'g-p221', ...slot, activity: 'cinema', place: 'space', spaceId: 'sp-kazakh' })
    expect((await as(student, 'plan', { groupId: 'g-p221', from: slot.date, to: slot.date })).map((x) => x.id)).toEqual([p.id])
    expect(await status(as(student, 'plan', { groupId: 'g-p222', from: slot.date, to: slot.date }))).toBe(403)
    await as(tutorF, 'removeActivity', { id: p.id })
    expect((await as(tutorF, 'spaceBookings', { from: slot.date, to: slot.date })).some((x) => x.spaceId === 'sp-kazakh')).toBe(false)
  })
  it('a tutor publishes only in the channel of their dormitory', async () => {
    const post = { title: 'Вечер кино', text: 'Сегодня в девять смотрим фильм вместе.', category: 'dorm', channel: 'girls' }
    const p = await as(tutorF, 'publishLife', post)
    expect(await status(as(tutorM, 'publishLife', post))).toBe(403)
    expect(await status(as(tutorM, 'removeLife', { id: p.id }))).toBe(403)
    expect((await as(student, 'lifePosts', { channel: 'girls' }))[0].id).toBe(p.id)
    expect(await status(as(teacher, 'lifePosts', { channel: 'girls' }))).toBe(403)
  })
})

describe('the new academic year', () => {
  it('moves groups up once, keeps the graduates for papers', async () => {
    const id = await adminId()
    expect(await status(as(id, 'moveYear'))).toBe(409)
    const summer = new Date('2027-07-01T05:00:00Z')
    const r = await as(id, 'moveYear', {}, summer)
    expect(r.graduated.sort()).toEqual(['3F-1', '3F-2'])
    expect(r.moved).toEqual([{ from: '2D-1', to: '3D-1' }, { from: '1F-2', to: '2F-2' }])
    expect(await status(as(id, 'moveYear', {}, summer))).toBe(409)
    expect((await as(id, 'allGroups', {}, summer)).map((g) => g.name)).toEqual(['2F-2', '3D-1'])
    expect((await as(id, 'yearPreview', {}, summer)).archived.map((a) => a.name).sort()).toEqual(['3F-1', '3F-2'])
    expect((await store.list('slots')).every((s) => ['2F-2', '3D-1'].includes(s.groupName))).toBe(true)
  })
})
