import type { AttendanceRecord, GradeEntry, Lesson, SubjectGrades } from '@/types'

export type JournalEntry = { lesson: Lesson; attendance?: AttendanceRecord; grades: GradeEntry[] }

export function joinLessons(lessons: Lesson[], attendance: AttendanceRecord[], grades: SubjectGrades[]): JournalEntry[] {
  return [...lessons].sort((a, b) => a.date.localeCompare(b.date) || a.pair - b.pair).map(lesson => ({
    lesson,
    attendance: lesson.cancelled ? undefined : attendance.find(a => a.date === lesson.date && a.pair === lesson.pair && a.subject === lesson.subject),
    grades: lesson.cancelled ? [] : (grades.find(g => g.subjectId === lesson.subjectId)?.entries ?? []).filter(g => g.date === lesson.date),
  }))
}

export function notesKey(userId: string) { return 'jihc.classJournal.notes:' + userId }
export function readNotes(userId: string): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(notesKey(userId)) ?? '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(Object.entries(raw).filter(([, value]) => typeof value === 'string'))
  } catch { return {} }
}
export function saveNote(userId: string, lessonId: string, value: string) {
  const notes = readNotes(userId)
  if (value.trim()) notes[lessonId] = value.trim()
  else delete notes[lessonId]
  localStorage.setItem(notesKey(userId), JSON.stringify(notes))
  return notes
}