/** Checks of the college rules. They run on the browser store and, in the backend, on PostgreSQL. */
import { beforeEach, describe, expect, it } from 'vitest'
import { demoUsers } from '@/mocks/data'
import type { Role } from '@/types'
import type { Ctx, Store } from './db'
import { mondayOf, plusDays, today } from './kit'
import { routes, type OpInput, type OpName, type OpResult } from './routes'
import { DEMO_CODE, DEMO_STUDENT } from './seed'

const now = new Date('2026-12-23T05:35:00Z') // Wednesday, 10:35 in Taraz

export function coreRules(name: string, make: (now: Date) => Promise<Store>) {
  describe(`rules of the college: ${name}`, () => {
    let db: Store
    beforeEach(async () => { db = await make(now) }, 60000)
    const ctx = (role: Role, at = now): Ctx => {
      const u = demoUsers[role]
      return { db, now: at, locale: 'ru', actor: { id: u.id, role, name: `${u.lastName} ${u.firstName[0]}.`, gender: u.gender, permissions: role === 'teacher' ? ['books'] : [] } }
    }
    const as = <K extends OpName>(role: Role, op: K, input?: OpInput<K>) => (routes[op].run as (c: Ctx, i: unknown) => Promise<OpResult<K>>)(ctx(role), input ?? {})
    const status = (p: Promise<unknown>) => p.then(() => 200, (e: { status?: number }) => e.status ?? String(e))
    const d = (n: number) => plusDays(today(ctx('admin')), n)

    it('takes a payment, refuses more than is due, returns the debt after a refund', async () => {
      const before = await as('student', 'payMine')
      const charge = before.charges.find((c) => c.left > 0)!
      expect(await status(as('accountant', 'payRecord', { chargeId: charge.id, amount: charge.left + 1, method: 'cash', paidOn: d(0) }))).toBe(409)
      expect(await status(as('student', 'payRecord', { chargeId: charge.id, amount: 1, method: 'cash', paidOn: d(0) }))).toBe(403)
      const p = await as('accountant', 'payRecord', { chargeId: charge.id, amount: charge.left, method: 'cash', paidOn: d(0) })
      expect((await as('student', 'payMine')).account.debt).toBe(before.account.debt - charge.left)
      await as('accountant', 'payRefund', { id: p.id, reason: 'Ошибка кассы' })
      expect((await as('student', 'payMine')).account.debt).toBe(before.account.debt)
      expect(await status(as('accountant', 'payRefund', { id: p.id, reason: 'Ещё раз' }))).toBe(409)
      expect((await as('admin', 'auditLog')).map((a) => a.action)).toEqual(expect.arrayContaining(['payment.create', 'payment.refund']))
    })
    it('loads the accounting file once: the second time nothing changes', async () => {
      const accounts = await as('accountant', 'payList')
      const [a, b] = accounts.filter((x) => x.contractNo && x.debt > 0)
      const rows = [{ key: a.contractNo!, debt: 0 }, { key: b.contractNo!, debt: b.debt + 500 }, { key: 'нет такого', debt: 1 }]
      const preview = await as('accountant', 'payImport', { fileName: 'долги.xlsx', rows })
      expect(preview.changes).toHaveLength(2)
      expect(preview.notFound).toEqual(['нет такого'])
      expect((await as('accountant', 'payAccount', { id: a.studentId })).account.debt).toBe(a.debt)
      await as('accountant', 'payImport', { fileName: 'долги.xlsx', rows, apply: true })
      expect((await as('accountant', 'payAccount', { id: a.studentId })).account.debt).toBe(0)
      expect((await as('accountant', 'payAccount', { id: b.studentId })).account.debt).toBe(b.debt + 500)
      expect((await as('accountant', 'payImport', { fileName: 'долги.xlsx', rows })).changes).toEqual([])
    })
    it('charges tuition to fee-paying students only and reminds once a day', async () => {
      const grant = (await as('accountant', 'payList')).find((x) => x.funding === 'grant')!
      const input = { studentIds: [grant.studentId], kind: 'tuition' as const, title: 'Обучение', amount: 1000, dueDate: d(5) }
      expect(await status(as('accountant', 'payAddCharges', input))).toBe(422)
      expect(await status(as('accountant', 'payAddCharges', { ...input, kind: 'meals' }))).toBe(200)
      expect((await as('accountant', 'payRemind')).sent).toBeGreaterThan(0)
      expect(await status(as('accountant', 'payRemind'))).toBe(409)
      expect((await as('parent', 'notices')).some((n) => n.category === 'payments')).toBe(true)
    })
    it('shows a parent only their own children', async () => {
      const stranger = (await as('accountant', 'payList')).find((x) => x.studentId !== DEMO_STUDENT)!
      expect(await status(as('parent', 'payMine', { studentId: stranger.studentId }))).toBe(404)
      expect(await status(as('parent', 'childStudy', { studentId: stranger.studentId }))).toBe(404)
      expect(await status(as('parent', 'careRecords'))).toBe(403)
      expect(await status(as('parent', 'linkChild', { code: 'WRONG' }))).toBe(404)
      await as('parent', 'linkChild', { code: DEMO_CODE })
      expect(await as('parent', 'family')).toHaveLength(2)
      expect(await status(as('parent', 'linkChild', { code: DEMO_CODE }))).toBe(404)
    })
    it('lets a resident go home only after the parent and the tutor agree', async () => {
      const [l] = (await as('student', 'leaves', {})).filter((x) => x.consent === 'pending')
      expect(await status(as('student', 'askLeave', { from: l.from, to: l.to, reason: 'Домой' }))).toBe(409)
      expect(await status(as('student', 'consentLeave', { id: l.id, ok: true }))).toBe(403)
      await as('parent', 'consentLeave', { id: l.id, ok: true })
      expect(await status(as('parent', 'consentLeave', { id: l.id, ok: false }))).toBe(409)
      // the demo tutor looks after boys: a girl's leave is not theirs
      expect(await status(as('tutor', 'decideLeave', { id: l.id, ok: true }))).toBe(404)
      const own = (await as('tutor', 'leaves', {})).find((x) => x.decision === 'pending')!
      await as('tutor', 'decideLeave', { id: own.id, ok: true })
      expect(await status(as('tutor', 'returned', { id: own.id }))).toBe(200)
    })
    it('keeps the evening mark of the dormitory', async () => {
      const [first] = await as('tutor', 'dormDay', {})
      await as('tutor', 'markDorm', { day: d(0), marks: [{ studentId: first.studentId, status: 'absent', reason: 'Не пришёл' }] })
      await as('tutor', 'markDorm', { day: d(0), marks: [{ studentId: first.studentId, status: 'present' }] })
      expect((await as('tutor', 'dormDay', {})).find((x) => x.studentId === first.studentId)).toMatchObject({ status: 'present' })
      expect(await status(as('tutor', 'markDorm', { day: d(1), marks: [] }))).toBe(422)
      expect(await status(as('tutor', 'markDorm', { day: d(0), marks: [{ studentId: DEMO_STUDENT, status: 'present' }] }))).toBe(404)
    })
    it('takes an appeal through the curator to the facilities office and closes it', async () => {
      const a = (await as('teacher', 'appeals')).find((x) => x.status === 'new')!
      await as('teacher', 'forwardAppeal', { id: a.id })
      expect(await status(as('teacher', 'answerAppeal', { id: a.id, answer: 'Поздно' }))).toBe(409)
      const t = (await as('facilities', 'tickets')).find((x) => x.fromStudent)!
      expect(await status(as('teacher', 'moveTicket', { id: t.id, status: 'closed' }))).toBe(409)
      await as('facilities', 'moveTicket', { id: t.id, status: 'work', assignee: 'Сейткали А.' })
      await as('facilities', 'moveTicket', { id: t.id, status: 'done' })
      await as('teacher', 'moveTicket', { id: t.id, status: 'closed' })
      expect((await as('student', 'appeals')).find((x) => x.id === a.id)?.status).toBe('closed')
    })
    it('gives a certificate through the academic office', async () => {
      expect(await status(as('student', 'orderCertificate', { kind: 'transcript', lang: 'en', copies: 1 }))).toBe(409)
      const c = await as('parent', 'orderCertificate', { studentId: DEMO_STUDENT, kind: 'study', lang: 'kz', copies: 2 })
      expect(await status(as('student', 'decideCertificate', { id: c.id, status: 'ready' }))).toBe(403)
      expect(await status(as('office', 'decideCertificate', { id: c.id, status: 'issued' }))).toBe(409)
      await as('office', 'decideCertificate', { id: c.id, status: 'ready' })
      expect((await as('office', 'certificateFacts', { id: c.id })).groupName).toBe('3F-1')
    })
    it('opens only the curated group and notices data changed after the transfer', async () => {
      const list = await as('teacher', 'curatorGroup')
      expect(new Set(list.map((s) => s.groupName))).toEqual(new Set(['3F-1']))
      expect(JSON.stringify(list)).not.toContain('Демонстрационная запись')
      const id = list[0].studentId
      await as('teacher', 'govMark', { system: 'balazhan', id })
      const state = async () => (await as('teacher', 'govList', { system: 'balazhan' })).find((s) => s.studentId === id)!.state
      expect(await state()).toBe('done')
      await db.update('students', id, { address: 'Новый адрес, 1' })
      expect(await state()).toBe('changed')
      const other = (await as('accountant', 'payList')).find((x) => x.groupName !== '3F-1')!
      expect(await status(as('teacher', 'govStudent', { system: 'balazhan', id: other.studentId }))).toBe(404)
    })
    it('enrols an applicant whose originals are all in place', async () => {
      const file = await as('applicant', 'upload', { name: 'a.pdf', mime: 'application/pdf', data: 'JVBERi0=' })
      await as('applicant', 'saveApplication', { fullName: 'Касымов Тимур', birthDate: '2011-04-05', gender: 'male', iin: '000009000099', phone: '+7 700 111 22 33', address: 'Тараз, 1', school: 'Школа №1', specialty: 'Информационные технологии', funding: 'paid', parentName: 'Касымов Асхат', parentPhone: '+7 700 111 22 34', consent: true })
      expect(await status(as('applicant', 'submitApplication'))).toBe(422)
      for (const kind of ['id', 'school', 'medical', 'photo'] as const) await as('applicant', 'attachDocument', { kind, fileId: file.id })
      const a = await as('applicant', 'submitApplication')
      expect(await status(as('applicant', 'saveApplication', { fullName: 'Другой Человек' }))).toBe(409)
      expect(await status(as('admission', 'decideApplication', { id: a.id, status: 'accepted' }))).toBe(409)
      for (const kind of ['id', 'school', 'medical', 'photo'] as const) await as('admission', 'markOriginal', { id: a.id, kind, original: true })
      await as('admission', 'decideApplication', { id: a.id, status: 'accepted' })
      const { placed } = await as('admission', 'enrol', { orderNo: '12' })
      expect(placed.find((p) => p.fullName === 'Касымов Т.')?.groupName).toMatch(/^1F/)
      expect((await db.get('users', demoUsers.applicant.id))?.role).toBe('student')
    })
    it('keeps the records of the psychologist and the medical office apart', async () => {
      const [r] = await as('psychologist', 'careRecords')
      expect(r).not.toHaveProperty('body')
      expect(await status(as('medic', 'careRecord', { id: r.id }))).toBe(404)
      expect(await status(as('director', 'careRecord', { id: r.id }))).toBe(403)
      await as('psychologist', 'careRecord', { id: r.id })
      expect((await as('admin', 'auditLog'))[0].action).toBe('care.open')
      expect(JSON.stringify(await as('director', 'summary'))).not.toContain('Демонстрационная запись')
    })
    it('lends every copy once', async () => {
      const [book] = (await as('librarian', 'books')).filter((b) => b.copies === 1)
      expect(await status(as('librarian', 'issueBook', { bookId: book.id, studentId: DEMO_STUDENT, dueOn: d(14) }))).toBe(409)
      const loan = (await as('librarian', 'loans', {})).find((l) => l.bookId === book.id && !l.returnedOn)!
      await as('librarian', 'returnBook', { id: loan.id })
      expect(await status(as('librarian', 'issueBook', { bookId: book.id, studentId: DEMO_STUDENT, dueOn: d(14) }))).toBe(200)
      expect(await status(as('student', 'addBook', { title: 'x', author: 'y', year: 2020, copies: 1 }))).toBe(403)
      expect(await status(as('teacher', 'addBook', { title: 'x', author: 'y', year: 2020, copies: 1 }))).toBe(200)
    })
    it('confirms a week after every gap is closed, and a lesson pushes a booking out', async () => {
      const monday = plusDays(mondayOf(d(0)), 7)
      let w = await as('deputy', 'week', { monday })
      expect(w.blocking).toBeGreaterThan(0)
      expect(w.issues.every((i) => i.kind === 'absent' || i.kind === 'hours')).toBe(true)
      expect(await status(as('deputy', 'confirmWeek', { monday }))).toBe(409)
      for (const i of w.issues) {
        if (i.kind !== 'absent') continue
        await as('deputy', 'changeLesson', { date: i.lesson.date, groupName: i.lesson.groupName, pair: i.lesson.pair, kind: 'substitute', teacher: i.free[0] })
      }
      w = await as('deputy', 'week', { monday })
      expect(w.blocking).toBe(0)
      await as('deputy', 'confirmWeek', { monday })
      expect(await status(as('teacher', 'changeLesson', { date: monday, groupName: '3F-1', pair: 1, kind: 'cancel' }))).toBe(403)
      const hall = (await as('student', 'rooms')).find((r) => r.name === 'Актовый зал')!
      const lesson = w.lessons.find((l) => l.groupName === '3F-1')!
      const b = await as('student', 'bookRoom', { roomId: hall.id, date: lesson.date, start: lesson.start, end: lesson.end, purpose: 'Репетиция' })
      expect(b.status).toBe('pending')
      await as('deputy', 'changeLesson', { date: lesson.date, groupName: lesson.groupName, pair: lesson.pair, kind: 'room', room: hall.name })
      expect((await as('student', 'roomBookings')).mine.find((x) => x.date === lesson.date)?.status).toBe('rejected')
      expect(await status(as('student', 'bookRoom', { roomId: hall.id, date: lesson.date, start: lesson.start, end: lesson.end, purpose: 'Репетиция' }))).toBe(409)
    })
    it('books a weekly series and skips taken dates', async () => {
      const hall = (await as('teacher', 'rooms')).find((r) => r.name === 'Актовый зал')!
      const r = await as('teacher', 'bookRoom', { roomId: hall.id, date: d(3), start: '15:00', end: '16:00', purpose: 'Клуб дебатов', until: d(17) })
      expect(r.skipped).toEqual([d(3)])
      expect(r.booked).toHaveLength(2)
      expect(r.status).toBe('approved') // the demo teacher answers for the hall
    })
    it('sends the workload to the director and closes it while it waits', async () => {
      await as('deputy', 'sendApproval', { kind: 'workload' })
      const [line] = (await as('deputy', 'workload')).lines
      expect(await status(as('deputy', 'dropWorkload', { id: line.id }))).toBe(409)
      expect(await status(as('deputy', 'decideApproval', { kind: 'workload', ok: true }))).toBe(403)
      expect(await status(as('director', 'decideApproval', { kind: 'workload', ok: false }))).toBe(422)
      await as('director', 'decideApproval', { kind: 'workload', ok: false, note: 'Проверьте часы' })
      expect(await status(as('deputy', 'dropWorkload', { id: line.id }))).toBe(200)
    })
    it('gives homework to the own group, keeps drafts private and closes the work after the review', async () => {
      const [subject] = (await as('teacher', 'teacherSubjects')).filter((x) => x.groupIds.includes('g-p221'))
      const input = { groupId: 'g-p221', subjectId: subject.id, title: 'Формы', instructions: 'Соберите форму', dueOn: d(1) }
      expect(await status(as('student', 'giveHomework', input))).toBe(403)
      expect(await status(as('teacher', 'giveHomework', { ...input, subjectId: 's-math' }))).toBe(404)
      expect(await status(as('teacher', 'giveHomework', { ...input, dueOn: d(-1) }))).toBe(422)
      expect(await status(as('teacher', 'giveHomework', { ...input, dueOn: d(3) }))).toBe(422) // Saturday
      const h = await as('teacher', 'giveHomework', input)
      expect((await as('student', 'notices')).some((n) => n.title === 'Новое задание')).toBe(true)
      expect(await status(as('student', 'answerHomework', { id: h.id, submit: true }))).toBe(422)
      expect(await status(as('student', 'answerHomework', { id: 'hw-6', text: 'чужая группа', submit: true }))).toBe(404)

      const file = await as('student', 'upload', { name: 'work.pdf', mime: 'application/pdf', data: 'JVBERi0=' })
      await as('student', 'answerHomework', { id: h.id, text: 'Черновик', fileId: file.id, submit: false })
      expect(await as('teacher', 'homeworkAnswers', { id: h.id })).toEqual([])
      expect(await status(as('teacher', 'file', { id: file.id }))).toBe(404)
      await as('student', 'answerHomework', { id: h.id, text: 'Готово', fileId: file.id, submit: true })
      const [a] = await as('teacher', 'homeworkAnswers', { id: h.id })
      expect(a).toMatchObject({ text: 'Готово', fileName: 'work.pdf', studentId: DEMO_STUDENT })
      expect(await status(as('teacher', 'file', { id: file.id }))).toBe(200)
      expect((await as('teacher', 'givenHomework')).find((x) => x.id === h.id)).toMatchObject({ submitted: 1, waiting: 1 })

      expect(await status(as('teacher', 'homeworkAnswers', { id: 'hw-2' }))).toBe(404)
      await as('teacher', 'reviewHomework', { id: h.id, answerId: a.id, feedback: 'Хорошо' })
      expect((await as('student', 'myHomework')).find((x) => x.id === h.id)?.answer?.feedback).toBe('Хорошо')
      expect(await status(as('student', 'answerHomework', { id: h.id, text: 'Ещё раз', submit: true }))).toBe(409)
    })
    it('lets the staff run their own events and tells those who registered', async () => {
      const input = { title: 'Вечер настольных игр', date: d(5), time: '17:00', place: 'Коворкинг', category: 'culture' as const, capacity: 1 }
      for (const role of ['teacher', 'tutor', 'psychologist', 'medic', 'deputy', 'director', 'admin'] as const) expect(await status(as(role, 'saveEvent', input))).toBe(200)
      for (const role of ['student', 'parent', 'accountant'] as const) expect(await status(as(role, 'saveEvent', input))).toBe(403)
      expect(await status(as('medic', 'saveEvent', { ...input, date: d(0), time: '10:00' }))).toBe(422)

      const e = await as('psychologist', 'saveEvent', input)
      await as('student', 'joinEvent', { id: e.id, join: true })
      expect(await as('psychologist', 'eventGuests', { id: e.id })).toMatchObject([{ id: DEMO_STUDENT, groupName: '3F-1' }])
      expect(await status(as('teacher', 'eventGuests', { id: e.id }))).toBe(403)
      expect(await status(as('teacher', 'cancelEvent', { id: e.id }))).toBe(403)
      expect(await status(as('student', 'eventGuests', { id: e.id }))).toBe(403)

      await as('psychologist', 'saveEvent', { ...input, id: e.id, capacity: undefined, time: '18:00' })
      const seen = (await as('student', 'events')).find((x) => x.id === e.id)!
      expect(seen).toMatchObject({ time: '18:00', joined: true, canEdit: false })
      expect(seen.capacity).toBeUndefined()
      await as('admin', 'cancelEvent', { id: e.id })
      expect((await as('student', 'events')).some((x) => x.id === e.id)).toBe(false)
      expect((await as('student', 'notices')).map((x) => x.title)).toEqual(expect.arrayContaining(['Мероприятие перенесено', 'Мероприятие отменено']))
      expect(await status(as('deputy', 'saveEvent', { ...input, id: 'e-2', capacity: 3 }))).toBe(409)
    })
    it('keeps photos of a post for its readers and removes them with it', async () => {
      const send = (role: Role, mime = 'image/jpeg') => as(role, 'upload', { name: 'photo.jpg', mime, data: 'AAAA' })
      const post = { title: 'Вечер в общежитии', text: 'Собрались в холле и посмотрели фильм.', category: 'dorm' as const, channel: 'boys' as const }
      const [a, b] = [await send('tutor'), await send('tutor')]
      expect(await status(as('student', 'file', { id: a.id }))).toBe(404)
      expect(await status(as('tutor', 'publishLife', { ...post, photos: [(await send('admin')).id] }))).toBe(404)
      expect(await status(as('tutor', 'publishLife', { ...post, photos: [(await send('tutor', 'application/pdf')).id] }))).toBe(422)
      expect(await status(as('tutor', 'publishLife', { ...post, photos: Array.from({ length: 11 }, () => a.id) }))).toBe(422)

      const p = await as('tutor', 'publishLife', { ...post, photos: [a.id, b.id] })
      expect(p).toMatchObject({ cover: `file:${a.id}`, gallery: [`file:${b.id}`] })
      expect((await as('student', 'file', { id: b.id })).data).toBe('AAAA')
      expect(await status(as('teacher', 'file', { id: b.id }))).toBe(404)
      await as('tutor', 'removeLife', { id: p.id })
      expect(await status(as('tutor', 'file', { id: a.id }))).toBe(404)
    })
    it('lets a teacher write topics of their own lessons and shows them to the group', async () => {
      const week = { from: d(0), to: d(21) }
      const [l] = (await as('teacher', 'mySchedule', week)).filter((x) => x.groupId === 'g-p221' && x.date > d(6))
      const at = { date: l.date, groupId: l.groupId, pair: l.pair }
      const seen = async () => (await as('student', 'mySchedule', week)).find((x) => x.date === l.date && x.pair === l.pair)?.topic
      expect(await seen()).toBeUndefined()
      await as('teacher', 'saveTopics', { topics: [{ ...at, topic: ' Формы и проверка ввода ' }] })
      expect(await seen()).toBe('Формы и проверка ввода')
      await as('teacher', 'saveTopics', { topics: [{ ...at, topic: '' }] })
      expect(await seen()).toBeUndefined()

      const other = (await as('student', 'mySchedule', week)).find((x) => x.teacher !== l.teacher && !x.substitution)!
      expect(await status(as('teacher', 'saveTopics', { topics: [{ date: other.date, groupId: other.groupId, pair: other.pair, topic: 'Чужой урок' }] }))).toBe(422)
      expect(await status(as('student', 'saveTopics', { topics: [{ ...at, topic: 'Нет' }] }))).toBe(403)
    })
    it('gives the last seat of an event once and takes it back until the start', async () => {
      const seat = async () => (await as('student', 'events')).find((e) => e.id === 'e-1')!
      const { taken } = await seat()
      expect(await seat()).toMatchObject({ joined: false })
      await as('student', 'joinEvent', { id: 'e-1', join: true })
      await as('student', 'joinEvent', { id: 'e-1', join: true })
      expect(await seat()).toMatchObject({ joined: true, taken: taken + 1 })
      await as('student', 'joinEvent', { id: 'e-1', join: false })
      expect(await seat()).toMatchObject({ joined: false, taken })

      expect(await status(as('student', 'joinEvent', { id: 'e-3', join: true }))).toBe(409) // full
      expect(await status(as('teacher', 'joinEvent', { id: 'e-1', join: true }))).toBe(403)
      await db.update('events', 'e-1', { date: d(0), time: '10:35' })
      expect(await status(as('student', 'joinEvent', { id: 'e-1', join: true }))).toBe(409) // it has started
    })
    it('gives reports by role and scope', async () => {
      expect(await status(as('teacher', 'runReport', { dataset: 'payments', min: 0 }))).toBe(403)
      const own = await as('teacher', 'runReport', { dataset: 'grades', min: '100' })
      expect(new Set(own.rows.map((r) => r.group))).toEqual(new Set(['3F-1']))
      expect((await as('director', 'runReport', { dataset: 'payments', min: 1 })).rows.length).toBeGreaterThan(0)
      expect((await as('librarian', 'reports')).every((r) => r.dataset === 'library')).toBe(true)
    })
    it('lets only the administrator give rights, never lock themself out', async () => {
      const me = (await as('admin', 'people')).find((u) => u.id === demoUsers.admin.id)!
      expect(await status(as('teacher', 'people'))).toBe(403)
      expect(await status(as('admin', 'saveUser', { ...me, role: 'teacher' }))).toBe(409)
      expect(await status(as('admin', 'saveUser', { ...me, id: undefined, email: 'new@demo.jihc.kz', role: 'librarian' }))).toBe(200)
      expect(await status(as('admin', 'saveCatalogs', { scale: [{ min: 50, letter: 'A', five: 5, gpa: 4 }], controls: [{ name: 'Экзамен', weight: 1 }] }))).toBe(422)
    })
    it('reads a timetable file and refuses it whole when a row is wrong', async () => {
      const good = { groupName: '3F-1', weekday: 0, pair: 1, subject: 'Алгоритмы', teacher: 'Иванов И.', room: '305' }
      const bad = await as('office', 'importSlots', { rows: [good, { ...good, pair: 2, room: 'нет' }] })
      expect(bad.errors).toMatchObject([{ row: 3, kind: 'room' }])
      expect(await status(as('office', 'importSlots', { rows: [good, { ...good }], apply: true }))).toBe(409)
      await as('office', 'importSlots', { rows: [good], apply: true })
      expect(await db.list('slots', { groupName: '3F-1' })).toHaveLength(1)
    })
  })
}
