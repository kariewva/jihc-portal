import { beforeEach, expect, it } from 'vitest'
import { attendanceStats, attendanceHistory, timetableChanges, homeworkStatus, readNoticePrefs, saveNoticePrefs } from '@/features/study/model'
import { buildLessons } from '@/mocks/data'
import { buildAttendance } from '@/services/mock/grades.mock'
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
it('tells what is due, late and handed in', () => {
  expect(homeworkStatus({ dueOn: '2026-12-24' }, '2026-12-24')).toBe('pending')
  expect(homeworkStatus({ dueOn: '2026-12-24', answer: {} }, '2026-12-25')).toBe('overdue')
  expect(homeworkStatus({ dueOn: '2026-12-24', answer: { submittedAt: '2026-12-26T10:00:00Z' } }, '2026-12-27')).toBe('submitted')
})
it('separates announcement bookmarks by user', () => {
  saveNoticePrefs('a', {read:['one'],saved:['one']})
  expect(readNoticePrefs('a').saved).toEqual(['one'])
  expect(readNoticePrefs('b')).toEqual({read:[],saved:[]})
})
