import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import TeacherDashboard from '@/pages/teacher/TeacherDashboard'
import { academicService } from '@/services/academic.service'
import { buildLessons } from '@/mocks/data'
import { lessonQuery, matchesLesson, readLessonTarget, teacherChanges } from '@/features/overview/teacher'

const lessons = buildLessons('teacher', new Date(2026, 11, 24), 1, true)
const lesson = lessons[0]

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 24, 10, 35))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('encodes the exact group, subject, date and period for each quick action', () => {
  const target = readLessonTarget(new URLSearchParams(lessonQuery(lesson)))
  expect(target).not.toBeNull()
  expect(matchesLesson(lesson, target!)).toBe(true)
  expect(matchesLesson({...lesson, pair: lesson.pair + 1}, target!)).toBe(false)
  expect(readLessonTarget(new URLSearchParams(lessonQuery({...lesson, date:'2026-12-26'})))).toBeNull()
  expect(readLessonTarget(new URLSearchParams(lessonQuery({...lesson, pair:99})))).toBeNull()
})

it('detects cancellations, room changes and lessons removed from the teacher timetable', () => {
  expect(teacherChanges(lessons, lessons)).toEqual([])
  expect(teacherChanges([{...lesson, cancelled:true}], [lesson])[0].kinds).toContain('cancelled')
  expect(teacherChanges([{...lesson, room:'999'}], [lesson])[0].kinds).toContain('room')
  expect(teacherChanges([], [lesson])[0].removed).toBe(true)
})

it('opens the exact lesson actions, hides actions on cancellation and does not add unrelated cards', async () => {
  signInDemo('teacher')
  const nextDay = {...lesson, id:'tomorrow', date:'2026-12-25', subject:'Not today'}
  const cancelled = {...lesson, id:'cancelled', start:'17:05', end:'17:50', pair:6, subject:'Cancelled class', cancelled:true}
  vi.spyOn(academicService, 'getSchedule').mockResolvedValue([lesson, cancelled, nextDay])
  renderScreen(<TeacherDashboard/>, {locale:'en'})
  const topic = await screen.findByRole('link', {name:'Lesson topic · '+lesson.groupName+' · '+lesson.subject+' · '+lesson.start})
  expect(topic).toHaveAttribute('href','/app/teacher/topics?'+lessonQuery(lesson))
  const row = topic.closest('li')!
  expect(within(row).getByRole('link',{name:/Grades ·/})).toHaveAttribute('href','/app/teacher/journal?'+lessonQuery(lesson))
  expect(within(row).getByRole('link',{name:/Attendance ·/})).toHaveAttribute('href','/app/teacher/attendance?'+lessonQuery(lesson))
  expect(screen.queryByText('Not today')).not.toBeInTheDocument()
  const cancelledRow = screen.getAllByText('Cancelled class')[0].closest('li')!
  expect(within(cancelledRow).queryByRole('link')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading',{name:'Academic announcements'})).not.toBeInTheDocument()
  expect(screen.getByRole('heading',{name:'Timetable changes'})).toBeInTheDocument()
})

it('shows today as a day off, rather than tomorrow’s schedule', async () => {
  vi.setSystemTime(new Date(2026, 11, 26, 10))
  signInDemo('teacher')
  vi.spyOn(academicService, 'getSchedule').mockResolvedValue([{...lesson, date:'2026-12-28'}])
  renderScreen(<TeacherDashboard/>, {locale:'en'})
  expect(await screen.findByText('Today is a day off')).toBeInTheDocument()
  expect(screen.queryByText(lesson.subject)).not.toBeInTheDocument()
  expect(screen.getByRole('link',{name:'Grades'})).toHaveAttribute('href','/app/teacher/journal')
})
