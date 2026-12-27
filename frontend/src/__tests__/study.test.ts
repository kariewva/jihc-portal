import { beforeEach, expect, it } from 'vitest'
import { attendanceStats, attendanceHistory, timetableChanges, demoHomework, homeworkStatus, saveSubmission, readSubmissions, readNoticePrefs, saveNoticePrefs } from '@/features/study/model'
import { buildLessons } from '@/mocks/data'
import { buildAttendance } from '@/services/mock/grades.mock'
import { isSchoolDay } from '@/utils/schoolDays'
beforeEach(() => localStorage.clear())
it('calculates attendance without inventing missing records', () => {
  const records = buildAttendance()
  expect(attendanceStats([]).rate).toBeNull()
  expect(attendanceStats(records).total).toBe(records.length)
  expect(attendanceHistory(records, '', 'absent', '').every(r => r.status === 'absent')).toBe(true)
})
it('distinguishes teacher, room and cancelled lessons', () => {
  const [lesson] = buildLessons('student', new Date(2026, 11, 21), 1)
  expect(timetableChanges([lesson], [lesson])).toEqual([])
  expect(timetableChanges([{...lesson, teacher: 'New teacher', room: '999', cancelled: true}], [lesson])[0].kinds).toEqual(['cancelled','teacher','room'])
})
it('keeps homework IDs stable and deadlines on school days', () => {
  const lessons = buildLessons('student', new Date(2026, 11, 21), 5)
  const work = demoHomework(lessons, 'en')
  expect(work.length).toBeGreaterThan(0)
  expect(work.every(a => isSchoolDay(a.due))).toBe(true)
  expect(demoHomework([...lessons].reverse(), 'ru').map(a => a.id).sort()).toEqual(work.map(a => a.id).sort())
  expect(homeworkStatus(work[0], undefined, '2027-01-01')).toBe('overdue')
  saveSubmission('a', work[0].id, {text:'Response', submittedAt:'2026-12-24T10:00:00Z'})
  expect(homeworkStatus(work[0], readSubmissions('a')[work[0].id], '2027-01-01')).toBe('submitted')
  expect(readSubmissions('b')).toEqual({})
})
it('separates announcement bookmarks by user', () => {
  saveNoticePrefs('a', {read:['one'],saved:['one']})
  expect(readNoticePrefs('a').saved).toEqual(['one'])
  expect(readNoticePrefs('b')).toEqual({read:[],saved:[]})
})
