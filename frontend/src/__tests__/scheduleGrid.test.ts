import { describe, expect, it } from 'vitest'
import { gridBlocks, lunchWindow, PERIODS, position } from '@/features/schedule/grid'
import { buildGroupLessons, buildLessons } from '@/mocks/data'
import { SCHEDULE_GROUPS } from '@/features/schedule/catalog'
import { fromISODate } from '@/utils'

const monday = fromISODate('2026-12-21')
describe('horizontal schedule', () => {
  it('covers all observed periods and preserves separate repeated period 5', () => {
    expect(PERIODS).toHaveLength(11)
    expect(PERIODS.filter(p => p[0] === '5')).toHaveLength(2)
    expect(position('08:30')).toBe(0)
    expect(position('17:50')).toBe(100)
  })
  it('splits a first-year pair around lunch without drawing over the break', () => {
    const lesson = buildGroupLessons('1F-1', monday, 1).find(l => l.pair === 3)!
    expect(lesson).toBeDefined()
    const blocks = gridBlocks([lesson])
    expect(blocks.map(b => [b.start, b.end])).toEqual([['12:00','12:45'], ['13:40','14:25']])
    expect(lunchWindow(1)).toEqual({ start: '12:45', end: '13:40' })
    expect(lunchWindow(3)).toEqual({ start: '13:35', end: '14:35' })
  })
  it('merges repeating adjacent equivalent lessons and separates simultaneous lessons', () => {
    const a = buildLessons('student', monday, 1)[0]
    const b = { ...a, id: 'second', start: '10:20', end: '11:55' }
    expect(gridBlocks([a, b])).toHaveLength(1)
    expect(gridBlocks([a, { ...a, id: 'parallel', groupId: 'other' }]).map(x => x.lane)).toEqual([0, 1])
    expect(gridBlocks([a, { ...b, room: 'different' }])).toHaveLength(2)
  })
  it('generates distinct demo schedules for all 17 groups, on school days only', () => {
    expect(SCHEDULE_GROUPS).toHaveLength(17)
    for (const g of SCHEDULE_GROUPS) {
      const list = buildGroupLessons(g, monday, 7)
      expect(list.length).toBeGreaterThan(0)
      expect(list.every(l => l.groupName === g && l.date <= '2026-12-25' && l.course === Number(g[0]))).toBe(true)
    }
  })
  it('regular student timetable excludes mock substitutions', () => {
    expect(buildLessons('student', monday, 5).some(l => l.substitution)).toBe(true)
    expect(buildLessons('student', monday, 5, true).every(l => !l.substitution)).toBe(true)
  })
})
