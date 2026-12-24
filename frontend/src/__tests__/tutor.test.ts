import { afterEach, expect, it } from 'vitest'
import { signInDemo } from '@/test/renderScreen'
import { tutorService } from '@/services/tutor.service'
import { call } from '@/services/core.service'
import { STORAGE_KEYS } from '@/services/config'
import { femaleTutor } from '@/mocks/data'

afterEach(() => sessionStorage.clear())

it('separates the two dorm rosters and denies curator access', async () => {
  signInDemo('teacher')
  await expect(tutorService.getTutorGroups()).rejects.toMatchObject({ status: 403 })
  await expect(call('dormDay', {})).rejects.toMatchObject({ status: 403 })
  signInDemo('tutor')
  const boys = await call('dormDay', {})
  sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ user: femaleTutor }))
  const girls = await call('dormDay', {})
  expect(girls.length).toBeGreaterThan(0)
  expect(boys.length).toBeGreaterThan(0)
  expect(girls.some((g) => boys.some((b) => b.studentId === g.studentId))).toBe(false)
  // each tutor sees only the groups assigned to them
  expect(new Set(boys.map((b) => b.groupName))).toEqual(new Set(['3F-2', '1F-2']))
})
