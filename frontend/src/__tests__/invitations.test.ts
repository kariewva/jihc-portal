import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role, User } from '@/types'
import { demoUsers } from '@/mocks/data'
import { STORAGE_KEYS } from '@/services/config'
import { resetMockBookings, spacesService } from '@/services/spaces.service'
import { resetMockPlan } from '@/services/activities.service'
import { contentService } from '@/services/content.service'

const signIn = (role: Role, gender: 'female' | 'male', id?: string) =>
  sessionStorage.setItem(
    STORAGE_KEYS.session,
    JSON.stringify({
      user: { ...(demoUsers[role as 'student'] as User), role, gender, ...(id ? { id } : {}) },
      accessToken: 'demo',
      isDemo: true,
    }),
  )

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

// Wednesday 16 Dec 2026, noon; the demo tutor is the tutor of 3F-2 and 1F-2
const DAY = '2026-12-19'
const joint = (groupIds: string[]) => ({
  spaceId: 'sp-mangal',
  date: DAY,
  start: '17:00',
  end: '18:00',
  groupIds,
  activity: 'bbq' as const,
})

describe('joint events', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 16, 12, 0))
    sessionStorage.clear()
    localStorage.clear()
    resetMockBookings()
    resetMockPlan()
  })
  afterEach(() => vi.useRealTimers())

  it('inviting another tutor’s group waits for an answer; two own groups do not', async () => {
    signIn('tutor', 'male')
    const invited = await run(spacesService.createBooking(joint(['g-p222', 'g-is231'])))
    expect(invited.guest).toMatchObject({ groupName: '2D-1', tutor: 'Нурланова Г.', status: 'pending' })
    const own = await run(
      spacesService.createBooking({
        ...joint(['g-p222', 'g-vt241']),
        spaceId: 'sp-tapchan-back',
        date: '2026-12-20',
        start: '15:00',
        end: '16:00',
      }),
    )
    expect(own.guest).toBeUndefined()
  })

  it('the invited tutor sees the invitation and accepts it', async () => {
    signIn('tutor', 'male')
    const b = await run(spacesService.createBooking(joint(['g-p222', 'g-is231'])))
    signIn('tutor', 'female', 'u-tu-nur')
    expect((await run(spacesService.getInvitations())).map((x) => x.id)).toContain(b.id)
    const r = await run(spacesService.respondInvitation(b.id, true))
    expect(r.guest?.status).toBe('accepted')
    expect(r.groupNames).toEqual(['3F-2', '2D-1'])
    expect((await run(spacesService.getInvitations())).map((x) => x.id)).not.toContain(b.id)
  })

  it('declining takes the group out of the booking and frees its time', async () => {
    signIn('tutor', 'male')
    const b = await run(spacesService.createBooking(joint(['g-p222', 'g-is231'])))
    signIn('tutor', 'female', 'u-tu-nur')
    const r = await run(spacesService.respondInvitation(b.id, false))
    expect(r.groupIds).toEqual(['g-p222'])
    const busy = await run(spacesService.getGroupBusy({ groupIds: ['g-is231'], from: DAY, to: DAY }))
    expect(busy.some((x) => x.bookingId === b.id)).toBe(false)
  })

  it('only the invited group’s tutor (or administration) answers', async () => {
    signIn('tutor', 'male')
    const b = await run(spacesService.createBooking(joint(['g-p222', 'g-is231'])))
    // the demo tutor is not the tutor of 2D-1
    await expect(run(spacesService.respondInvitation(b.id, true))).rejects.toMatchObject({ status: 403 })
    signIn('student', 'female')
    await expect(run(spacesService.respondInvitation(b.id, true))).rejects.toMatchObject({ status: 403 })
    signIn('admin', 'female')
    expect((await run(spacesService.respondInvitation(b.id, true))).guest?.status).toBe('accepted')
  })

  it('the demo tutor has an invitation waiting from the start', async () => {
    signIn('tutor', 'male')
    const list = await run(spacesService.getInvitations())
    expect(list.some((x) => x.guest?.groupName === '1F-2')).toBe(true)
  })

  it('the other tutor is asked whichever group was picked first', async () => {
    signIn('tutor', 'male')
    const b = await run(spacesService.createBooking(joint(['g-is231', 'g-p222'])))
    expect(b.guest).toMatchObject({ groupName: '2D-1', status: 'pending' })
    expect(b.groupNames).toEqual(['3F-2', '2D-1'])
  })

  it('the invited tutor is notified, and the inviter hears the answer', async () => {
    signIn('tutor', 'male')
    const b = await run(spacesService.createBooking(joint(['g-p222', 'g-is231'])))
    signIn('tutor', 'female', 'u-tu-nur')
    const invite = (await run(contentService.getNotifications())).find((n) => n.id === `inv-${b.id}`)
    expect(invite).toMatchObject({ kind: 'invitation', link: '/app/tutor', read: false })
    expect(invite?.text).toContain('3F-2 приглашает 2D-1')
    await run(spacesService.respondInvitation(b.id, false))
    expect((await run(contentService.getNotifications())).some((n) => n.id === `inv-${b.id}`)).toBe(false)
    signIn('tutor', 'male')
    const answer = (await run(contentService.getNotifications())).find((n) => n.id === `ans-${b.id}`)
    expect(answer).toMatchObject({ title: '2D-1 отказались', link: '/app/spaces' })
    await run(contentService.markNotificationsRead())
    expect((await run(contentService.getNotifications())).find((n) => n.id === `ans-${b.id}`)?.read).toBe(true)
  })

  it('the administration gets no invitation notices, and past invitations leave the bell', async () => {
    signIn('admin', 'female')
    expect((await run(contentService.getNotifications())).some((n) => n.kind === 'invitation')).toBe(false)
    signIn('tutor', 'male')
    vi.setSystemTime(new Date(2027, 0, 20, 12, 0))
    expect((await run(contentService.getNotifications())).some((n) => n.id === 'inv-bk-14')).toBe(false)
  })

  it('students get no invitation notices; staff do not get a student’s grade notices', async () => {
    signIn('tutor', 'male')
    const teacher = await run(contentService.getNotifications())
    expect(teacher.some((n) => n.id === 'inv-bk-14')).toBe(true)
    expect(teacher.every((n) => n.kind === 'invitation')).toBe(true)
    signIn('student', 'female')
    const student = await run(contentService.getNotifications())
    expect(student.length).toBeGreaterThan(0)
    expect(student.some((n) => n.kind === 'invitation')).toBe(false)
  })
})
