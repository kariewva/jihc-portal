import type { AttendanceRecord, AttendanceStatus, Lesson } from '@/types'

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

export type HomeworkStatus = 'pending' | 'overdue' | 'submitted'
export function homeworkStatus(work: { dueOn: string; answer?: { submittedAt?: string } }, today: string): HomeworkStatus {
  if (work.answer?.submittedAt) return 'submitted'
  return work.dueOn < today ? 'overdue' : 'pending'
}
function storageId(kind: string, userId: string) { return 'jihc.study.' + kind + ':' + userId }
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