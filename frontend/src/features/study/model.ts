import type { AttendanceRecord, AttendanceStatus, Lesson, Locale } from '@/types'
import { addDays, fromISODate, startOfWeek, toISODate } from '@/utils'
import { schoolDay } from '@/utils/schoolDays'
import { lessonTopic } from '@/features/classJournal/model'

export function attendanceStats(records: AttendanceRecord[]) {
  const result = { present: 0, absent: 0, late: 0, excused: 0 }
  records.forEach(r => result[r.status]++)
  return { ...result, total: records.length, rate: records.length ? Math.round((result.present + result.late) / records.length * 1000) / 10 : null }
}
export function attendanceHistory(records: AttendanceRecord[], subject: string, status: AttendanceStatus | 'all', search: string) {
  const q = search.trim().toLowerCase()
  return records.filter(r => (!subject || r.subject === subject) && (status === 'all' || r.status === status) && (!q || [r.subject, r.teacher, r.note ?? ''].some(s => s.toLowerCase().includes(q))))
    .sort((a, b) => b.date.localeCompare(a.date) || a.pair - b.pair)
}

export type ChangeKind = 'cancelled' | 'teacher' | 'room' | 'subject' | 'other'
export type TimetableChange = { key: string; lesson: Lesson; before?: Lesson; kinds: ChangeKind[] }
const slot = (l: Lesson) => [l.date, l.groupName, l.pair].join(':')
export function timetableChanges(current: Lesson[], regular: Lesson[]): TimetableChange[] {
  const originals = new Map(regular.map(l => [slot(l), l]))
  return current.flatMap(lesson => {
    const key = slot(lesson)
    const before = originals.get(key)
    const kinds: ChangeKind[] = []
    if (lesson.cancelled) kinds.push('cancelled')
    if (lesson.substitution?.originalTeacher || (before && before.teacher !== lesson.teacher)) kinds.push('teacher')
    if (before && before.room !== lesson.room) kinds.push('room')
    if (lesson.substitution?.originalSubject || (before && before.subjectId !== lesson.subjectId)) kinds.push('subject')
    if (!kinds.length && lesson.substitution) kinds.push('other')
    return kinds.length ? [{ key, lesson, before, kinds }] : []
  }).sort((a,b) => a.key.localeCompare(b.key))
}

export interface Homework { id: string; subjectId: string; subject: string; teacher: string; assigned: string; due: string; topic: string; lessonId: string }
export type HomeworkFile = { name: string; data: string; size: number }
export type Submission = { text: string; file?: HomeworkFile; submittedAt?: string }
export type Submissions = Record<string, Submission>
export type HomeworkStatus = 'pending' | 'overdue' | 'submitted' | 'planned'
/** Demo assignments are based on the first scheduled lesson of each subject each week. */
export function demoHomework(lessons: Lesson[], locale: Locale): Homework[] {
  const seen = new Set<string>()
  const out: Homework[] = []
  for (const l of [...lessons].sort((a, b) => a.date.localeCompare(b.date) || a.pair - b.pair)) {
    if (l.cancelled || l.type === 'exam' || l.subjectId === 's-pe') continue
    const topic = lessonTopic(l, locale, true)
    if (!topic) continue
    const id = toISODate(startOfWeek(fromISODate(l.date))) + ':' + l.subjectId
    if (seen.has(id)) continue
    seen.add(id)
    out.push({ id, subjectId: l.subjectId, subject: l.subject, teacher: l.teacher, assigned: l.date, due: toISODate(schoolDay(addDays(fromISODate(l.date), 3))), topic, lessonId: l.id })
  }
  return out.sort((a,b) => a.due.localeCompare(b.due) || a.subject.localeCompare(b.subject))
}
export function homeworkStatus(work: Homework, submission: Submission | undefined, today: string): HomeworkStatus {
  if (submission?.submittedAt) return 'submitted'
  if (work.assigned > today) return 'planned'
  return work.due < today ? 'overdue' : 'pending'
}
function storageId(kind: string, userId: string) { return 'jihc.study.' + kind + ':' + userId }
export function readSubmissions(userId: string): Submissions {
  try {
    const value = JSON.parse(localStorage.getItem(storageId('homework', userId)) ?? '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v && typeof v === 'object' && typeof (v as Submission).text === 'string')) as Submissions
  } catch { return {} }
}
export function saveSubmission(userId: string, id: string, draft: Submission) {
  const values = { ...readSubmissions(userId), [id]: draft }
  localStorage.setItem(storageId('homework', userId), JSON.stringify(values))
  return values
}
export type NoticePrefs = { read: string[]; saved: string[] }
export function readNoticePrefs(userId: string): NoticePrefs {
  try {
    const value = JSON.parse(localStorage.getItem(storageId('announcements', userId)) ?? '{}')
    return { read: Array.isArray(value.read) ? value.read.filter((v: unknown) => typeof v === 'string') : [], saved: Array.isArray(value.saved) ? value.saved.filter((v: unknown) => typeof v === 'string') : [] }
  } catch { return { read: [], saved: [] } }
}
export function saveNoticePrefs(userId: string, value: NoticePrefs) {
  localStorage.setItem(storageId('announcements', userId), JSON.stringify(value))
  return value
}