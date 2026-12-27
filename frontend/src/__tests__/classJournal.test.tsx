import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { signInDemo, renderScreen } from '@/test/renderScreen'
import ClassJournalPage from '@/pages/student/ClassJournalPage'
import { buildLessons } from '@/mocks/data'
import { buildAttendance } from '@/services/mock/grades.mock'
import { joinLessons, lessonTopic, readNotes, saveNote } from '@/features/classJournal/model'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 24, 18))
  localStorage.clear()
  sessionStorage.clear()
})
afterEach(() => vi.useRealTimers())

it('matches attendance with the actual timetable and does not invent records for future lessons', () => {
  const lessons = buildLessons('student', new Date(2026, 11, 21), 5)
  const records = joinLessons(lessons, buildAttendance(), [])
  expect(records.filter(r => r.lesson.date === '2026-12-23').every(r => r.attendance?.subject === r.lesson.subject)).toBe(true)
  expect(records.filter(r => r.lesson.date === '2026-12-25').every(r => !r.attendance)).toBe(true)
  expect(joinLessons([{ ...lessons[0], cancelled: true }], buildAttendance(), [])[0].attendance).toBeUndefined()
  expect(lessonTopic(lessons[0], 'en', false)).toBeUndefined()
  expect(lessonTopic({ ...lessons[0], topic: 'Approved topic' }, 'en', false)).toBe('Approved topic')
})
it('scopes notes to each user, and removes cleared notes', () => {
  saveNote('first', 'lesson', 'Test')
  expect(readNotes('first').lesson).toBe('Test')
  expect(readNotes('second').lesson).toBeUndefined()
  saveNote('first', 'lesson', ' ')
  expect(readNotes('first').lesson).toBeUndefined()
})
it('opens a lesson, saves a note and filters the journal to notes', async () => {
  signInDemo('student')
  renderScreen(<ClassJournalPage />, { locale: 'en', path: '/app/journal', at: '/app/journal?date=2026-12-21' })
  const lesson = (await screen.findAllByRole('button', { name: /open lesson: Web programming/i }))[0]
  await userEvent.click(lesson)
  const dialog = await screen.findByRole('dialog')
  await userEvent.type(within(dialog).getByLabelText('Personal note'), 'Review components')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save note' }))
  expect(within(dialog).getByRole('status')).toHaveTextContent('Note saved')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'notes')
  expect(screen.getAllByRole('button', { name: /open lesson:/i })).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: /open lesson:/i }))
  expect(await screen.findByDisplayValue('Review components')).toBeInTheDocument()
}, 15000)