import type { AttendanceRecord, AttendanceStatus, GradeEntry, SubjectGrades, WorkType } from '@/types'
import { addDays, round1, toISODate } from '@/utils'
import { buildLessons, studentSubjects } from '@/mocks/data'
import { clockNow } from '@/utils/clock'

/* Deterministic pseudo-random so the demo looks the same on every reload */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const workTitles: Record<WorkType, string> = {
  current: 'Работа на занятии',
  quiz: 'Тест',
  lab: 'Лабораторная работа',
  project: 'Проект',
  midterm: 'Рубежный контроль',
  exam: 'Экзамен',
  homework: 'Домашнее задание',
}

const bias: Record<string, number> = {
  's-web': 10, 's-db': 4, 's-math': -6, 's-eng': 6, 's-kaz': 8, 's-os': 0, 's-pe': 12,
}

export function buildStudentGrades(semesterId: string): SubjectGrades[] {
  const rnd = seeded(semesterId === 'sem-1' ? 7 : 19)
  const today = clockNow()
  const base = semesterId === 'sem-1' ? today : addDays(today, -150)

  return studentSubjects.map((s) => {
    const entries: GradeEntry[] = []
    const types: WorkType[] = ['current', 'lab', 'quiz', 'current', 'homework', 'lab', 'midterm', 'current', 'quiz', 'project']
    types.forEach((wt, i) => {
      const d = addDays(base, -(types.length - i) * 7 - Math.floor(rnd() * 3))
      const raw = 68 + (bias[s.id] ?? 0) + rnd() * 26 + i * 0.6
      const value = Math.max(40, Math.min(100, Math.round(raw)))
      entries.push({
        id: `${s.id}-${semesterId}-${i}`,
        subjectId: s.id,
        date: toISODate(d),
        value,
        maxValue: 100,
        workType: wt,
        title: `${workTitles[wt]}${wt === 'lab' || wt === 'quiz' ? ` №${i + 1}` : ''}`,
        comment: value >= 95 ? 'Отличная работа, всё выполнено полностью.' : value < 60 ? 'Нужно доработать и пересдать до конца месяца.' : undefined,
        teacher: s.teacher,
      })
    })
    const average = round1(entries.reduce((a, e) => a + e.value, 0) / entries.length)
    return { subjectId: s.id, subject: s.name, teacher: s.teacher, average, entries }
  })
}

export function buildAttendance(): AttendanceRecord[] {
  const rnd = seeded(42)
  const out: AttendanceRecord[] = []
  const today = clockNow()
  const lessons = buildLessons('student', addDays(today, -99), 100)
  for (const lesson of lessons.reverse()) {
    // Do not mark attendance for lessons that have not ended yet.
    if (lesson.date === toISODate(today) && lesson.end > today.toTimeString().slice(0, 5)) continue
    if (lesson.cancelled) continue
    const r = rnd()
    const status: AttendanceStatus = r > 0.94 ? 'absent' : r > 0.89 ? 'late' : r > 0.86 ? 'excused' : 'present'
    out.push({
      id: 'att-' + lesson.id,
      date: lesson.date,
      pair: lesson.pair,
      subject: lesson.subject,
      teacher: lesson.teacher,
      status,
      note: status === 'excused' ? 'Справка' : status === 'late' ? 'Опоздание 10 мин' : undefined,
    })
  }
  return out
}
