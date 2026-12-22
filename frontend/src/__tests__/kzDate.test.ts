import { describe, expect, it } from 'vitest'
import { formatDate, relativeTime } from '@/utils'

describe('Kazakh dates', () => {
  const day = '2026-12-20'
  it('writes months and weekdays in Kazakh whatever the browser knows', () => {
    expect(formatDate(day, 'kz')).toBe('20 желтоқсан')
    expect(formatDate(day, 'kz', { weekday: 'long', day: 'numeric', month: 'long' })).toBe('жексенбі, 20 желтоқсан')
    expect(formatDate(day, 'kz', { weekday: 'short', day: 'numeric', month: 'short' })).toBe('жс, 20 жел.')
    expect(formatDate(day, 'kz', { month: 'long', year: 'numeric' }).replace(/\s/g, ' ')).toBe('желтоқсан 2026 ж.')
    expect(formatDate(day, 'kz', { day: '2-digit', month: '2-digit' })).toBe('20.12')
  })

  it('keeps the time zone', () => {
    const late = '2026-11-30T20:00:00Z'
    expect(formatDate(late, 'kz', { month: 'long', timeZone: 'Asia/Almaty' })).toBe('желтоқсан')
    expect(formatDate(late, 'kz', { month: 'long', timeZone: 'UTC' })).toBe('қараша')
  })

  it('says how long ago', () => {
    const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString()
    expect(relativeTime(ago(3), 'kz')).toBe('3 сағат бұрын')
    expect(relativeTime(ago(24), 'kz')).toBe('кеше')
    expect(relativeTime(ago(24 * 5), 'kz')).toBe('5 күн бұрын')
  })
})
