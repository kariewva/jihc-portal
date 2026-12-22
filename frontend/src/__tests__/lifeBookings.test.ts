import { expect, it } from 'vitest'
import { changeBooking, seats } from '@/features/life/booking'

it('accepts only one booking for the final seat and releases it on cancellation', () => {
  const last = changeBooking({}, 'e-1', 'a', true)!
  expect(seats('e-1', last)).toEqual({ occupied: 50, capacity: 50, left: 0 })
  expect(changeBooking(last, 'e-1', 'a', true)).toBe(last)
  expect(changeBooking(last, 'e-1', 'b', true)).toBeNull()
  const cancelled = changeBooking(last, 'e-1', 'a', false)!
  expect(changeBooking(cancelled, 'e-1', 'b', true)?.['e-1']).toEqual(['b'])
  expect(changeBooking({}, 'e-3', 'a', true)).toBeNull()
})
