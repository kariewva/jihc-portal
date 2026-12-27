import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import StudentDashboard from '@/pages/student/StudentDashboard'
import { announcements, buildLessons, events } from '@/mocks/data'
import { demoHomework } from '@/features/study/model'
import { academicNotices, homeAssignments, lessonsToday, nextStudyDate, upcomingEvents } from '@/features/overview/model'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 24, 9))
})
afterEach(() => vi.useRealTimers())

it('selects one day and finds the next school day', () => {
  const lessons = buildLessons('student', new Date(2026, 11, 21), 7)
  expect(lessonsToday(lessons, '2026-12-24').length).toBeGreaterThan(0)
  expect(lessonsToday(lessons, '2026-12-26')).toEqual([])
  expect(nextStudyDate(lessons, '2026-12-21')).toBe('2026-12-22')
})

it('keeps academic notices separate from social events', () => {
  const notices = academicNotices(announcements)
  expect(notices.length).toBeGreaterThan(0)
  expect(notices.every(n => ['academic','important','group'].includes(n.category))).toBe(true)
  const items = [{...events[0], date:'2026-12-24', time:'09:00'}, {...events[1], date:'2026-12-24', time:'10:00'}]
  expect(upcomingEvents(items, new Date('2026-12-24T04:30:00Z'))).toEqual([items[1]])
})

it('excludes completed homework from the overview', () => {
  const work = demoHomework(buildLessons('student', new Date(2026, 11, 21), 5),'en')
  expect(work.length).toBeGreaterThan(0)
  const tasks = homeAssignments(work, {[work[0].id]:{ text:'Done',submittedAt:'2026-12-24T08:00:00Z' }},'2027-01-01')
  expect(tasks.overdue.some(w=>w.id===work[0].id)).toBe(false)
  expect(tasks.preview.length).toBeLessThanOrEqual(3)
})

it('renders separate academic and life sections and persists greeting dismissal', async () => {
  signInDemo('student')
  const first = renderScreen(<StudentDashboard/>, {locale:'en'})
  const academics = screen.getByRole('region',{name:'Academics'})
  const life = screen.getByRole('region',{name:'College life'})
  expect(within(academics).getByRole('heading',{name:/today.s timetable/i})).toBeInTheDocument()
  expect(within(academics).getByRole('heading',{name:'Academic announcements'})).toBeInTheDocument()
  expect(within(life).getByRole('heading',{name:'Upcoming events'})).toBeInTheDocument()
  expect(within(academics).queryByRole('heading',{name:'Upcoming events'})).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button',{name:'Dismiss greeting'}))
  expect(screen.queryByRole('button',{name:'Dismiss greeting'})).not.toBeInTheDocument()
  first.unmount()
  renderScreen(<StudentDashboard/>, {locale:'en'})
  expect(screen.queryByRole('button',{name:'Dismiss greeting'})).not.toBeInTheDocument()
})
