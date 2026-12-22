import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role, User } from '@/types'
import { demoUsers } from '@/mocks/data'
import { spaces } from '@/mocks/spaces'
import { STORAGE_KEYS } from '@/services/config'
import { overlaps, resetMockBookings, spacesService, validateBooking, visibleSpaces } from '@/services/spaces.service'

const signIn = (u: User) => sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ user: u, accessToken: 'demo', isDemo: true }))
const as = (role: Role, gender?: 'female' | 'male') => ({ ...demoUsers[role as 'student'], role, gender })

/** runs a mock call with its sleep() under fake timers */
async function run<T>(p: Promise<T>) {
  const settled = p.then(
    (v) => ({ ok: true as const, v }),
    (e: unknown) => ({ ok: false as const, e }),
  )
  await vi.runAllTimersAsync()
  const r = await settled
  if (!r.ok) throw r.e
  return r.v
}

const DAY = '2026-12-17'
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2026, 11, 17, h, m)
}

describe('who sees which spaces', () => {
  it('girls never see the boys’ dormitory, and the other way round', () => {
    const girls = visibleSpaces(spaces, { role: 'student', gender: 'female' })
    const boys = visibleSpaces(spaces, { role: 'teacher', gender: 'male' })
    expect(girls.some((s) => s.gender === 'male')).toBe(false)
    expect(boys.some((s) => s.gender === 'female')).toBe(false)
    expect(girls.map((s) => s.name)).toEqual(
      expect.arrayContaining(['Activity room', 'Kazakh room', 'Mezun room', 'Reading room', 'Locman room']),
    )
  })

  it('outdoor spaces are shared by everyone', () => {
    const outdoor = spaces.filter((s) => s.zone === 'outdoor').map((s) => s.id)
    for (const g of ['female', 'male'] as const) {
      expect(visibleSpaces(spaces, { role: 'student', gender: g }).map((s) => s.id)).toEqual(expect.arrayContaining(outdoor))
    }
  })

  it('without a known gender only the shared spaces show; admin sees all', () => {
    expect(visibleSpaces(spaces, { role: 'teacher' }).every((s) => s.zone === 'outdoor')).toBe(true)
    expect(visibleSpaces(spaces, { role: 'admin' })).toHaveLength(spaces.length)
  })
})

describe('booking rules', () => {
  const ok = { date: DAY, start: '21:00', end: '22:00', groupIds: ['g-p221'] }

  it('accepts an evening booking for one or two groups', () => {
    expect(validateBooking(ok, at('12:00'))).toBeNull()
    expect(validateBooking({ ...ok, groupIds: ['g-p221', 'g-p222'] }, at('12:00'))).toBeNull()
  })

  it('rejects no group, three groups, reversed times, lights-out and the past', () => {
    expect(validateBooking({ ...ok, groupIds: [] }, at('12:00'))).not.toBeNull()
    expect(validateBooking({ ...ok, groupIds: ['a', 'b', 'c'] }, at('12:00'))).not.toBeNull()
    expect(validateBooking({ ...ok, start: '22:00', end: '21:00' }, at('12:00'))).not.toBeNull()
    expect(validateBooking({ ...ok, end: '23:00' }, at('12:00'))).not.toBeNull()
    expect(validateBooking(ok, at('21:30'))).not.toBeNull()
    expect(validateBooking({ ...ok, date: '2026-12-16' }, at('12:00'))).not.toBeNull()
  })

  it('touching bookings do not overlap, crossing ones do', () => {
    expect(overlaps({ start: '21:00', end: '22:00' }, { start: '22:00', end: '22:30' })).toBe(false)
    expect(overlaps({ start: '21:00', end: '22:00' }, { start: '21:45', end: '22:30' })).toBe(true)
  })
})

describe('booking service (mock)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(at('12:00'))
    sessionStorage.clear()
    localStorage.clear()
    resetMockBookings()
  })
  afterEach(() => vi.useRealTimers())

  it('a tutor books an assigned group, the same slot then conflicts', async () => {
    signIn(as('tutor', 'male'))
    const input = { spaceId: 'sp-b-study', date: DAY, start: '19:00', end: '20:00', groupIds: ['g-p221'], activity: 'study' as const }
    await expect(run(spacesService.createBooking(input))).rejects.toMatchObject({ status: 403 })
    signIn(as('teacher', 'male'))
    await expect(run(spacesService.createBooking(input))).rejects.toMatchObject({ status: 403 })
    signIn(as('tutor', 'male'))
    input.groupIds = ['g-p222']
    const b = await run(spacesService.createBooking(input))
    expect(b).toMatchObject({ groupNames: ['3F-2'], bookedById: demoUsers.tutor.id })
    await expect(run(spacesService.createBooking({ ...input, start: '19:30', end: '20:30' }))).rejects.toMatchObject({ status: 409 })
  })

  it('a student can look but not book', async () => {
    signIn(as('student', 'female'))
    const list = await run(spacesService.getSpaces())
    expect(list.some((s) => s.gender === 'male')).toBe(false)
    await expect(
      run(
        spacesService.createBooking({
          spaceId: 'sp-kazakh',
          date: DAY,
          start: '19:00',
          end: '20:00',
          groupIds: ['g-p221'],
          activity: 'tea',
        }),
      ),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('cannot book a room of the other dormitory even by id', async () => {
    signIn(as('tutor', 'male'))
    await expect(
      run(
        spacesService.createBooking({
          spaceId: 'sp-kazakh',
          date: DAY,
          start: '19:00',
          end: '20:00',
          groupIds: ['g-p221'],
          activity: 'tea',
        }),
      ),
    ).rejects.toMatchObject({ status: 404 })
  })

  it('only the author or the administration cancels a booking', async () => {
    signIn(as('tutor', 'male'))
    const week = await run(spacesService.getBookings({ from: '2026-12-14', to: '2026-12-20' }))
    const others = week.find((b) => b.bookedById !== demoUsers.tutor.id)!
    await expect(run(spacesService.cancelBooking(others.id))).rejects.toMatchObject({ status: 403 })
    signIn(as('admin', 'female'))
    await run(spacesService.cancelBooking(others.id))
    const after = await run(spacesService.getBookings({ from: '2026-12-14', to: '2026-12-20' }))
    expect(after.some((b) => b.id === others.id)).toBe(false)
  })
})
