import type { Lesson } from '@/types'
import { timetableChanges, type TimetableChange } from '@/features/study/model'
import { isSchoolDay } from '@/utils/schoolDays'

export type LessonTarget = Pick<Lesson, 'groupId' | 'subjectId' | 'date' | 'pair'>
export function lessonQuery(l: LessonTarget): string {
  return new URLSearchParams({ group: l.groupId, subject: l.subjectId, date: l.date, pair: String(l.pair) }).toString()
}
export function readLessonTarget(params: URLSearchParams): LessonTarget | null {
  const groupId = params.get('group') ?? '', subjectId = params.get('subject') ?? ''
  const date = params.get('date') ?? '', pair = Number(params.get('pair'))
  return groupId && subjectId && /^\d{4}-\d{2}-\d{2}$/.test(date) && isSchoolDay(date)
    && Number.isInteger(pair) && pair >= 1 && pair <= 6 ? { groupId, subjectId, date, pair } : null
}
export function matchesLesson(l: LessonTarget, target: LessonTarget) {
  return l.groupId === target.groupId && l.subjectId === target.subjectId && l.date === target.date && l.pair === target.pair
}
export type TeacherChange = TimetableChange & { removed?: boolean }
export function teacherChanges(current: Lesson[], regular: Lesson[]): TeacherChange[] {
  // The teacher's current timetable no longer contains a lesson reassigned to a colleague.
  const slot = (l: Lesson) => [l.date, l.groupName, l.pair].join(':')
  const seen = new Set(current.map(slot))
  const removed: TeacherChange[] = regular.filter(l => !seen.has(slot(l))).map(l => ({
    key: slot(l), lesson: l, before: l, kinds: ['other'], removed: true,
  }))
  return [...timetableChanges(current, regular), ...removed].sort((a,b) => (a.lesson.date+a.lesson.start).localeCompare(b.lesson.date+b.lesson.start))
}
