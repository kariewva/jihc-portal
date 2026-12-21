import { addDays, fromISODate, round1, startOfWeek, toISODate } from '@/utils'
import { isSchoolDay } from '@/utils/schoolDays'
import { lessonKey, type Marks } from './attendanceSession'

export type Period = 'week' | 'month' | 'all'

export function savedLessons(storage: Storage, teacher: string | undefined, group: string, subject: string, date: string, period: Period) {
  const start = startOfWeek(fromISODate(date))
  const from = toISODate(start)
  const to = toISODate(addDays(start, 4))
  const result: Marks[] = []
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (!key?.startsWith('attendance:v1:')) continue
    try {
      const [, , , day, pair] = JSON.parse(key.slice('attendance:v1:'.length))
      if (key !== lessonKey(teacher, group, subject, day, pair) || !isSchoolDay(day)) continue
      if (period === 'week' && (day < from || day > to)) continue
      if (period === 'month' && day.slice(0, 7) !== date.slice(0, 7)) continue
      const marks = JSON.parse(storage.getItem(key) ?? 'null')
      if (marks && typeof marks === 'object') result.push(marks)
    } catch {
      continue
    }
  }
  return result
}

export function summarize(lessons: Marks[], id: string) {
  const counts = { present: 0, late: 0, absent: 0, excused: 0 }
  for (const lesson of lessons) {
    const status = lesson[id]
    if (Object.hasOwn(counts, status)) counts[status]++
  }
  const attended = counts.present + counts.late
  const total = attended + counts.absent + counts.excused
  return { ...counts, rate: total ? round1(100 * attended / total) : null }
}
