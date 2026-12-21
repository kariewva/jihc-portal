import type { JournalData } from '@/types'
import { applyChanges, type Changes } from './journalChanges'
import { journalThreshold } from './filterJournal'
import { initialWork, type Works } from './work'
import { summarize } from './attendanceReport'
import type { Marks } from './attendanceSession'

export function journalKey(teacher: string | undefined, group: string, subject: string) {
  return 'journal:v1:' + JSON.stringify([teacher, group, subject])
}

export function studentReport(id: string, data: JournalData, changes: Changes, works: Works, lessons: Marks[]) {
  const row = applyChanges(data, changes, works).find(r => r.studentId === id)
  const scores = data.dates.flatMap((date, index) => {
    const score = row?.grades[index]
    return score == null ? [] : [{ date, score, work: works[date] ?? initialWork }]
  }).sort((a, b) => a.date.localeCompare(b.date))
  const average = scores.length && row ? row.average : null
  return {
    scores, average, below: average !== null && average < journalThreshold,
    attendance: summarize(lessons, id),
  }
}
