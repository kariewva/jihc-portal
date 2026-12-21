import { expect, it } from 'vitest'
import { fromISODate, toISODate } from '@/utils'
import { isSchoolDay, schoolDay } from '@/utils/schoolDays'
import { savedLessons, summarize } from '@/pages/teacher/attendanceReport'
import { lessonKey } from '@/pages/teacher/attendanceSession'
import { buildLessons } from '@/mocks/data'
import { buildAttendance } from '@/services/mock/grades.mock'

it('keeps weekends out of schedules and attendance history', () => {
  for (const role of ['student', 'teacher'] as const) {
    const lessons = buildLessons(role, fromISODate('2026-12-21'), 7)
    expect(lessons.length).toBeGreaterThan(0)
    expect(lessons.every(lesson => isSchoolDay(lesson.date))).toBe(true)
  }
  expect(buildAttendance().every(record => isSchoolDay(record.date))).toBe(true)
})

it('skips both weekend days across a month boundary', () => {
  for (const day of ['2026-01-31', '2026-02-01']) {
    expect(isSchoolDay(day)).toBe(false)
    expect(toISODate(schoolDay(fromISODate(day)))).toBe('2026-02-02')
    expect(toISODate(schoolDay(fromISODate(day), -1))).toBe('2026-01-30')
  }
  expect(isSchoolDay('2026-02-02')).toBe(true)
  expect(isSchoolDay('2026-02-30')).toBe(false)
})

it('counts only recorded marks and includes late arrivals', () => {
  expect(summarize([{ a: 'late' }, { a: 'present' }, { a: 'absent' }, { a: 'excused' }, {}], 'a'))
    .toEqual({ present: 1, late: 1, absent: 1, excused: 1, rate: 50 })
  expect(summarize([], 'a').rate).toBeNull()
})

it('filters saved lessons by date and subject, ignoring weekends and replacing repeat saves', () => {
  const storage = window.sessionStorage
  const set = (day: string, subject = 's') => storage.setItem(lessonKey('t','g',subject,day,1), '{"a":"late"}')
  set('2026-01-30')
  set('2026-02-01')
  set('2026-02-02')
  set('2026-02-02')
  set('2026-02-02', 'other')
  set('2026-02-12')
  for (const [period, n] of [['week',1],['month',2],['all',3]] as const) {
    expect(savedLessons(storage,'t','g','s','2026-02-02',period)).toHaveLength(n)
  }
  storage.clear()
})
