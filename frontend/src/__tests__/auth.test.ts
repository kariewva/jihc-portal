import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authService } from '@/services/auth.service'
import { USE_MOCKS } from '@/services/config'
import { groups } from '@/mocks/data'

describe('demo auth (mock service)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it('runs on mocks by default', () => {
    expect(USE_MOCKS).toBe(true)
  })

  it.each(['student', 'teacher', 'tutor', 'admin'] as const)('demo login as %s gives a demo session for that role', async (role) => {
    const p = authService.demoLogin(role)
    await vi.runAllTimersAsync()
    const s = await p
    expect(s.isDemo).toBe(true)
    expect(s.user.role).toBe(role)
    expect(new Date(s.expiresAt).getTime()).toBeGreaterThan(Date.now())
  })

  it('rejects a wrong password', async () => {
    const p = authService.login({ email: 'teacher1@demo.jihc.kz', password: 'nope' } as never)
    const check = expect(p).rejects.toMatchObject({ status: 401 })
    await vi.runAllTimersAsync()
    await check
  })

  it('the student’s group name is the current one, e.g. after a move to the next course', async () => {
    const g = groups.find((x) => x.id === 'g-p221')!
    const before = g.name
    g.name = '4F-1'
    try {
      const p = authService.demoLogin('student')
      await vi.runAllTimersAsync()
      expect((await p).user.groupName).toBe('4F-1')
    } finally {
      g.name = before
    }
  })
})
