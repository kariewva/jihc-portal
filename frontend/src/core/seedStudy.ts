/** Fictional grades, attendance, announcements and evenings for the backend's demo database. The browser demo has its own services for these. */
import { seedPlan } from '@/mocks/activities'
import { announcements, demoUsers, events } from '@/mocks/data'
import { seedLife } from '@/mocks/life'
import { seedBookings, spaces } from '@/mocks/spaces'
import type { AttendanceRow, GradeRow } from './db'
import { daysBetween, groupBy, inTimetable, isoDay, mondayOf, plusDays } from './kit'
import type { Seed } from './memoryStore'
import { buildSeed, DEMO_STUDENT } from './seed'

export function buildFullSeed(now: Date): Seed {
  const seed = buildSeed(now)
  const today = isoDay(now)
  const teacher = inTimetable(demoUsers.teacher)
  const grades: GradeRow[] = []
  const attendance: AttendanceRow[] = []
  /** the last lessons before today, newest first */
  const past = (weekdays: number[], days: number) => {
    const out: string[] = []
    for (let i = 1; i <= days; i++) {
      const d = plusDays(today, -i)
      if (weekdays.includes(daysBetween(mondayOf(d), d))) out.push(d)
    }
    return out
  }
  seed.groups.forEach((g) => {
    const students = seed.students.filter((s) => s.groupId === g.id)
    const slots = seed.slots.filter((s) => s.groupName === g.name && (g.id === 'g-p221' || s.teacher === teacher))
    ;[...groupBy(slots, (s) => s.subjectId).values()].forEach((list, k) => {
      const [{ subjectId, subject, teacher: by }] = list
      past([...new Set(list.map((s) => s.weekday))], 60).slice(0, 8).forEach((date, i) => {
        students.forEach((s, n) => {
          const r = (n * 31 + i * 17 + k * 7) % 100
          if (r < 28) return // not everyone gets a grade at every lesson
          grades.push({ id: `gr-${grades.length + 1}`, studentId: s.id, groupId: g.id, subjectId, subject, date, value: Math.min(100, Math.max(40, s.average + (r % 21) - 10)), teacher: by })
        })
      })
      for (const slot of list) {
        past([slot.weekday], 45).forEach((date, i) => {
          students.forEach((s, n) => {
            if (i > 0 && s.id !== DEMO_STUDENT) return // the whole group for a week, the demo student for longer
            const r = (n * 13 + i * 29 + slot.pair * 11 + slot.weekday * 5) % 100
            attendance.push({ id: `at-${attendance.length + 1}`, studentId: s.id, groupId: g.id, subjectId, subject, date, pair: slot.pair, status: r > 94 ? 'absent' : r > 89 ? 'late' : r > 86 ? 'excused' : 'present', teacher: by })
          })
        })
      }
    })
  })
  // the averages in the student's record come from the same grades
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  const marks = groupBy(attendance, (a) => a.studentId)
  const byStudent = groupBy(grades, (x) => x.studentId)
  for (const s of seed.students) {
    const own = byStudent.get(s.id)
    if (own) s.average = Math.round(mean([...groupBy(own, (x) => x.subjectId).values()].map((l) => mean(l.map((x) => x.value)))))
    const seen = marks.get(s.id)
    if (seen) s.attendanceRate = Math.round((seen.filter((a) => a.status === 'present' || a.status === 'late').length / seen.length) * 100)
  }
  return {
    ...seed, grades, attendance, spaces, events, lifePosts: seedLife().map((p) => ({ ...p, channel: p.channel ?? 'campus' })),
    announcements: announcements.filter((a) => ['important', 'academic', 'group'].includes(a.category)).map((a) => ({
      id: a.id, title: a.title, body: a.body, category: a.category, pinned: a.pinned, audience: a.audience, authorId: 'demo', authorName: a.author.name, authorPosition: a.author.position, publishedAt: a.publishedAt,
    })),
    spaceBookings: seedBookings(now).map(({ groupNames: _, guest, ...b }) => {
      const g = seed.groups.find((x) => x.id === guest?.groupId)
      return { ...b, guestGroupId: g?.id, guestTutorId: g && (b.id === 'bk-14' ? g.tutorMaleId : g.tutorFemaleId), guestStatus: guest?.status }
    }),
    plan: seedPlan(now).map(({ groupName: _, gender: _g, sharedWith: _s, pending: _p, ...p }) => p),
  }
}
