/** Homework: a teacher gives it to a group, a student answers, the teacher comments */
import type { Ctx, HomeworkAnswerRow, HomeworkRow } from '../db'
import { conflict, day, inTimetable, invalid, missing, newId, notify, only, optional, plusDays, self, text, today } from '../kit'
import { ownFile } from './students'
import { teacherSubjects } from './study'

const weekend = (d: string) => [0, 6].includes(new Date(d).getUTCDay())
type Answer = Omit<HomeworkAnswerRow, 'homeworkId' | 'studentId'>
export type MyHomework = HomeworkRow & { answer?: Answer }

/** a task of one's own group; any other is "not found" */
async function ofMyGroup(ctx: Ctx, id: string) {
  const s = await self(ctx)
  const h = await ctx.db.get('homework', String(id))
  return h && h.groupId === s.groupId ? { s, h } : missing(ctx)
}
async function given(ctx: Ctx, id: string): Promise<HomeworkRow> {
  only(ctx, 'teacher')
  const h = await ctx.db.get('homework', String(id))
  return h && h.teacherId === ctx.actor.id ? h : missing(ctx)
}

export async function myHomework(ctx: Ctx): Promise<MyHomework[]> {
  const s = await self(ctx)
  const [tasks, answers] = await Promise.all([ctx.db.list('homework', { groupId: s.groupId }), ctx.db.list('homeworkAnswers', { studentId: s.id })])
  return tasks
    .map((h) => {
      const a = answers.find((x) => x.homeworkId === h.id)
      return { ...h, answer: a && { id: a.id, text: a.text, fileId: a.fileId, fileName: a.fileName, submittedAt: a.submittedAt, feedback: a.feedback, reviewedAt: a.reviewedAt } }
    })
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
}
/** `submit: false` keeps a draft that only the student sees, or takes the work back until the teacher has commented on it */
export async function answerHomework(ctx: Ctx, input: { id: string; text?: string; fileId?: string; submit: boolean }) {
  const { s, h } = await ofMyGroup(ctx, input.id)
  const [old] = await ctx.db.list('homeworkAnswers', { homeworkId: h.id, studentId: s.id })
  if (old?.reviewedAt) conflict(ctx, ['Преподаватель уже проверил работу', 'Оқытушы жұмысты тексеріп қойды', 'The teacher has already reviewed this work'])
  const fileId = await ownFile(ctx, input.fileId)
  const body = optional(input.text, 4000) ?? ''
  const submit = input.submit === true
  if (submit && !body && !fileId) invalid(ctx, ['Добавьте ответ или файл', 'Жауап немесе файл қосыңыз', 'Add an answer or a file'])
  const values = { text: body, fileId, fileName: fileId && (await ctx.db.get('files', fileId))?.name, submittedAt: submit ? ctx.now.toISOString() : undefined }
  if (old) await ctx.db.update('homeworkAnswers', old.id, values)
  else await ctx.db.insert('homeworkAnswers', { id: newId(), homeworkId: h.id, studentId: s.id, ...values })
  if (submit && !old?.submittedAt) await notify(ctx, [h.teacherId], 'study', 'Сдана работа', `${s.fullName}: ${h.title}`, '/app/teacher/homework')
}

export async function givenHomework(ctx: Ctx) {
  only(ctx, 'teacher')
  const tasks = await ctx.db.list('homework', { teacherId: ctx.actor.id })
  if (!tasks.length) return []
  const [answers, students, groups] = await Promise.all([
    ctx.db.list('homeworkAnswers', { homeworkId: tasks.map((h) => h.id) }),
    ctx.db.list('students', { groupId: [...new Set(tasks.map((h) => h.groupId))] }),
    ctx.db.list('groups'),
  ])
  return tasks
    .map((h) => {
      const done = answers.filter((a) => a.homeworkId === h.id && a.submittedAt)
      return {
        ...h,
        groupName: groups.find((g) => g.id === h.groupId)?.name ?? '',
        students: students.filter((s) => s.groupId === h.groupId).length,
        submitted: done.length,
        waiting: done.filter((a) => !a.reviewedAt).length,
      }
    })
    .sort((a, b) => b.dueOn.localeCompare(a.dueOn))
}
/** the works that were handed in; a draft stays with its author */
export async function homeworkAnswers(ctx: Ctx, { id }: { id: string }) {
  const h = await given(ctx, id)
  const answers = (await ctx.db.list('homeworkAnswers', { homeworkId: h.id })).filter((a) => a.submittedAt)
  const students = answers.length ? await ctx.db.list('students', { id: answers.map((a) => a.studentId) }) : []
  return answers.map((a) => ({ ...a, fullName: students.find((s) => s.id === a.studentId)?.fullName ?? '' })).sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
}
export async function giveHomework(ctx: Ctx, input: { groupId: string; subjectId: string; title: string; instructions: string; dueOn: string }) {
  const subject = (await teacherSubjects(ctx)).find((x) => x.id === input.subjectId && x.groupIds.includes(input.groupId)) ?? missing(ctx)
  const dueOn = day(ctx, input.dueOn)
  if (dueOn < today(ctx) || dueOn > plusDays(today(ctx), 180)) invalid(ctx, ['Проверьте срок сдачи', 'Тапсыру мерзімін тексеріңіз', 'Check the due date'])
  if (weekend(dueOn)) invalid(ctx, ['Выберите учебный день', 'Оқу күнін таңдаңыз', 'Choose a school day'])
  const me = (await ctx.db.get('users', ctx.actor.id)) ?? missing(ctx)
  const h = await ctx.db.insert('homework', {
    id: newId(),
    groupId: input.groupId,
    subjectId: subject.id,
    subject: subject.name,
    teacherId: me.id,
    teacher: inTimetable(me),
    assignedOn: today(ctx),
    dueOn,
    title: text(ctx, input.title, ['Название', 'Атауы', 'Title'], { max: 120 }),
    instructions: text(ctx, input.instructions, ['Что сделать', 'Не істеу керек', 'What to do'], { max: 4000 }),
  })
  await notify(
    ctx,
    (await ctx.db.list('students', { groupId: h.groupId })).map((s) => s.userId),
    'study',
    'Новое задание',
    `${h.subject}: ${h.title}`,
    '/app/homework',
  )
  return h
}
export async function reviewHomework(ctx: Ctx, input: { id: string; answerId: string; feedback: string }) {
  const h = await given(ctx, input.id)
  const a = await ctx.db.get('homeworkAnswers', String(input.answerId))
  if (!a || a.homeworkId !== h.id || !a.submittedAt) return missing(ctx)
  await ctx.db.update('homeworkAnswers', a.id, { feedback: text(ctx, input.feedback, ['Комментарий', 'Пікір', 'Comment']), reviewedAt: ctx.now.toISOString() })
  await notify(ctx, [(await ctx.db.get('students', a.studentId))?.userId], 'study', 'Работа проверена', `${h.subject}: ${h.title}`, '/app/homework')
}
