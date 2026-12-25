import { describe, expect, it } from 'vitest'
import { buildDay, dayFocus, dayState, softBreaks } from '@/features/dashboard/studentDay'
import type { GroupBusy, Lesson, PlannedActivity } from '@/types'

const lesson = (start: string, end: string, more: Partial<Lesson> = {}) =>
  ({ id: start, date: '2026-12-25', start, end, subject: `S${start}`, course: 3, room: '1', ...more }) as Lesson
const etude = (start: string, end: string) => ({ kind: 'etude', start, end, title: 'Этюд' }) as GroupBusy
const film = { id: 'film', start: '21:00', end: '22:15', activity: 'cinema' } as PlannedActivity
const lessons = [lesson('12:00', '13:35'), lesson('08:30', '10:05'), lesson('14:35', '16:10')]
const etudes = [etude('18:40', '19:40'), etude('20:00', '20:40')]
const min = (h: number, m: number) => h * 60 + m

describe('the day of a student', () => {
  it('puts lessons, lunch, free time, study hours and the evening in order', () => {
    const day = buildDay(lessons, etudes, [film])
    expect(day.map((i) => [i.kind, i.start, i.end])).toEqual([
      ['lesson', '08:30', '10:05'],
      ['lesson', '12:00', '13:35'],
      ['lunch', '13:40', '14:25'],
      ['lesson', '14:35', '16:10'],
      ['free', '16:10', '18:40'],
      ['etude', '18:40', '20:40'],
      ['evening', '21:00', '22:15'],
    ])
    expect(day[5].parts).toHaveLength(2)
  })

  it('has no free time on a day without lessons, and nothing at all when nothing is planned', () => {
    expect(buildDay([], etudes).map((i) => i.kind)).toEqual(['etude'])
    expect(buildDay([])).toEqual([])
  })

  it('knows what is going on and what comes next', () => {
    const day = buildDay(lessons, etudes, [film])
    expect(dayFocus(day, min(12, 16))).toMatchObject({ now: { start: '12:00' }, next: { kind: 'lunch' } })
    expect(dayFocus(day, min(17, 0))).toMatchObject({ now: undefined, next: { kind: 'etude' } })
    expect(dayFocus(day, min(23, 0))).toEqual({ now: undefined, next: undefined })
    expect(dayState(day[0], min(10, 5))).toBe('done')
  })

  it('skips a cancelled lesson when it says what is next', () => {
    const day = buildDay([lesson('08:30', '10:05'), lesson('10:20', '11:55', { cancelled: true }), lesson('12:00', '13:35')])
    expect(dayFocus(day, min(9, 0)).next?.start).toBe('12:00')
  })

  it('lets only long words break, and keeps the letters', () => {
    expect(softBreaks('Базы данных')).toBe('Базы данных')
    const long = softBreaks('Профессиональный английский')
    expect(long).toContain('\u00AD')
    expect(long.replaceAll('\u00AD', '')).toBe('Профессиональный английский')
  })
})
