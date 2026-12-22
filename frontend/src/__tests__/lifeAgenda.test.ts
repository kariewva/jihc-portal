import { expect, it } from 'vitest'
import { agenda, calendarFile, toggleEvent } from '@/features/life/calendar'
import { displayGrade } from '@/pages/teacher/gradeScale'
import { toFivePoint } from '@/utils'
import { events } from '@/mocks/data'

it('adds and cancels events and orders personal dates chronologically', () => {
  const ids = toggleEvent(toggleEvent([], events[1].id), events[0].id)
  expect(agenda(events, ids)).toEqual(events.slice(0,2))
  expect(agenda(events, toggleEvent(ids, events[0].id))).toEqual([events[1]])
})

it('exports the selected campus time and escapes punctuation', () => {
  const file = calendarFile([{ ...events[0], date: '2026-12-25', time: '10:00', place: 'Hall, A' }])
  expect(file).toContain('DTSTART:20261225T050000Z')
  expect(file).toContain('LOCATION:Hall\\, A')
  expect(file).toContain('END:VEVENT\r\nEND:VCALENDAR')
})

it('keeps student and teacher five-point results consistent', () => {
  for (const score of [0, 49.9, 50, 69.9, 70, 74, 89.9, 90, 100]) {
    expect(String(toFivePoint(score))).toBe(displayGrade(score, 'five'))
  }
})
