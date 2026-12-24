/** Library, psychologist and medical office */
import type { CareKind, CareRecordRow, Ctx } from '../db'
import {
  audit, conflict, curatorOf, day, forbid, groupNames, invalid, missing, newId, notify, oneOf, only, optional, parentsOf, plusDays, self, student, text, today, tutorOf, whole,
} from '../kit'

/* ---------------- library ---------------- */
export async function books(ctx: Ctx) {
  only(ctx, 'librarian', 'student', 'teacher', 'director')
  const [list, loans] = await Promise.all([ctx.db.list('books'), ctx.db.list('loans')])
  const out = loans.filter((l) => !l.returnedOn)
  return list.map((b) => ({ ...b, free: b.copies - out.filter((l) => l.bookId === b.id).length })).sort((a, b) => a.title.localeCompare(b.title, 'ru'))
}
export async function loans(ctx: Ctx, { studentId }: { studentId?: string }) {
  const where = ctx.actor.role === 'librarian' ? (studentId ? { studentId } : {}) : { studentId: (await self(ctx)).id }
  const [rows, all, students, names] = await Promise.all([ctx.db.list('loans', where), ctx.db.list('books'), ctx.db.list('students'), groupNames(ctx)])
  const now = today(ctx)
  return rows
    .map((l) => {
      const s = students.find((x) => x.id === l.studentId)
      return { ...l, title: all.find((b) => b.id === l.bookId)?.title ?? '', fullName: s?.fullName ?? '', groupName: names.get(s?.groupId ?? '') ?? '', overdue: !l.returnedOn && l.dueOn < now }
    })
    .sort((a, b) => Number(!!a.returnedOn) - Number(!!b.returnedOn) || a.dueOn.localeCompare(b.dueOn))
}
export async function addBook(ctx: Ctx, input: { title: string; author: string; year: number; isbn?: string; copies: number }) {
  if (ctx.actor.role !== 'librarian' && !ctx.actor.permissions.includes('books')) forbid(ctx)
  return ctx.db.insert('books', {
    id: newId(), title: text(ctx, input.title, ['Название', 'Атауы', 'Title'], { max: 200 }), author: text(ctx, input.author, ['Автор', 'Авторы', 'Author'], { max: 200 }),
    year: whole(ctx, input.year, 1900, Number(today(ctx).slice(0, 4))), isbn: optional(input.isbn, 20), copies: whole(ctx, input.copies, 1, 1000),
  })
}
export async function issueBook(ctx: Ctx, input: { bookId: string; studentId: string; dueOn: string }) {
  only(ctx, 'librarian')
  const s = await student(ctx, input.studentId)
  const b = (await books(ctx)).find((x) => x.id === input.bookId) ?? missing(ctx)
  const dueOn = day(ctx, input.dueOn)
  if (dueOn <= today(ctx)) invalid(ctx, ['Срок возврата должен быть позже сегодняшнего дня', 'Қайтару мерзімі бүгіннен кейін болуы керек', 'The return date has to be after today'])
  if (b.free < 1) conflict(ctx, ['Все экземпляры выданы', 'Барлық дана берілген', 'Every copy is out'])
  if ((await ctx.db.list('loans', { bookId: b.id, studentId: s.id })).some((l) => !l.returnedOn)) conflict(ctx, ['Эта книга уже на руках у студента', 'Бұл кітап студентте', 'The student already has this book'])
  return ctx.db.insert('loans', { id: newId(), bookId: b.id, studentId: s.id, issuedOn: today(ctx), dueOn })
}
export async function returnBook(ctx: Ctx, { id }: { id: string }) {
  only(ctx, 'librarian')
  const l = (await ctx.db.get('loans', id)) ?? missing(ctx)
  if (l.returnedOn) conflict(ctx, ['Книга уже возвращена', 'Кітап қайтарылған', 'The book is already returned'])
  return ctx.db.update('loans', id, { returnedOn: today(ctx) })
}

/* ---------------- psychologist and medic: each sees only the records of their own kind ---------------- */
function careKind(ctx: Ctx): CareKind {
  only(ctx, 'psychologist', 'medic')
  return ctx.actor.role === 'medic' ? 'medical' : 'psych'
}
/** the list has no contents: reading one record is a separate, logged step */
export async function careRecords(ctx: Ctx) {
  const kind = careKind(ctx)
  const [rows, students, names] = await Promise.all([ctx.db.list('careRecords', { kind }), ctx.db.list('students'), groupNames(ctx)])
  return rows.sort((a, b) => b.day.localeCompare(a.day)).map(({ body: _, ...r }) => {
    const s = students.find((x) => x.id === r.studentId)
    return { ...r, fullName: s?.fullName ?? '', groupName: names.get(s?.groupId ?? '') ?? '', flagged: !!r.flagUntil && r.flagUntil >= today(ctx) }
  })
}
export async function careRecord(ctx: Ctx, { id }: { id: string }) {
  const kind = careKind(ctx)
  const r = await ctx.db.get('careRecords', id)
  if (!r || r.kind !== kind) return missing(ctx)
  await audit(ctx, 'care.open', 'care', id)
  return r
}
export async function addCareRecord(ctx: Ctx, input: { studentId: string; type: CareRecordRow['type']; body: string; flagDays?: number }) {
  const kind = careKind(ctx)
  const s = await student(ctx, input.studentId)
  const r = await ctx.db.insert('careRecords', {
    id: newId(), studentId: s.id, kind, type: oneOf(ctx, input.type, ['consult', 'appeal', 'visit'] as const), day: today(ctx), body: text(ctx, input.body, ['Содержание', 'Мазмұны', 'Contents'], { max: 5000 }),
    authorId: ctx.actor.id, flagUntil: input.flagDays ? plusDays(today(ctx), whole(ctx, input.flagDays, 1, 180)) : undefined,
  })
  await audit(ctx, 'care.create', 'care', r.id)
  if (r.flagUntil) {
    await notify(ctx, [await curatorOf(ctx, s)], 'requests', 'Нужно внимание', s.fullName, '/app/curator')
    await notify(ctx, [await tutorOf(ctx, s)], 'requests', 'Нужно внимание', s.fullName, '/app/dorm')
  }
  return { id: r.id }
}
export async function dropFlag(ctx: Ctx, { id }: { id: string }) {
  const r = await ctx.db.get('careRecords', id)
  if (!r || r.kind !== careKind(ctx)) return missing(ctx)
  await ctx.db.update('careRecords', id, { flagUntil: plusDays(today(ctx), -1) })
  await audit(ctx, 'care.unflag', 'care', id)
  return { id }
}
export async function exemptions(ctx: Ctx) {
  only(ctx, 'medic', 'teacher')
  const [rows, students, names] = await Promise.all([ctx.db.list('exemptions'), ctx.db.list('students'), groupNames(ctx)])
  return rows.sort((a, b) => b.to.localeCompare(a.to)).map((e) => {
    const s = students.find((x) => x.id === e.studentId)
    return { ...e, fullName: s?.fullName ?? '', groupName: names.get(s?.groupId ?? '') ?? '', active: e.from <= today(ctx) && e.to >= today(ctx) }
  })
}
export async function addExemption(ctx: Ctx, input: { studentId: string; scope: 'pe' | 'all'; from: string; to: string }) {
  only(ctx, 'medic')
  const s = await student(ctx, input.studentId)
  const from = day(ctx, input.from)
  const to = day(ctx, input.to)
  if (to < from) invalid(ctx, ['Дата окончания раньше начала', 'Аяқталу күні басталудан бұрын', 'The end is before the start'])
  const e = await ctx.db.insert('exemptions', { id: newId(), studentId: s.id, scope: oneOf(ctx, input.scope, ['pe', 'all'] as const), from, to, authorId: ctx.actor.id })
  // an illness closes the absences by itself
  if (e.scope === 'all') await ctx.db.insert('excuses', { id: newId(), studentId: s.id, from, to, reason: 'Освобождение медпункта', status: 'accepted', authorId: ctx.actor.id, createdAt: ctx.now.toISOString() })
  await notify(ctx, [s.userId, await curatorOf(ctx, s), ...(await parentsOf(ctx, s.id))], 'study', 'Освобождение', `${s.fullName}: ${from} – ${to}`)
  return e
}
