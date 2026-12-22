import { afterEach, expect, it } from 'vitest'
import { signInDemo } from '@/test/renderScreen'
import { tutorService } from '@/services/tutor.service'
import { STORAGE_KEYS } from '@/services/config'
import { femaleTutor, studentsByGroup } from '@/mocks/data'

afterEach(() => sessionStorage.clear())

it('separates the two dorm rosters and denies curator access', async () => {
  signInDemo('teacher')
  await expect(tutorService.getTutorGroups()).rejects.toMatchObject({ status: 403 })
  await expect(tutorService.roster('g-p221')).rejects.toMatchObject({ status: 403 })
  signInDemo('tutor')
  const boys = await tutorService.roster('g-p222')
  await expect(tutorService.roster('g-p221')).rejects.toMatchObject({ status: 403 })
  sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ user: femaleTutor }))
  const girls = await tutorService.roster('g-p222')
  expect(girls.length).toBeGreaterThan(0)
  expect(boys.length).toBeGreaterThan(0)
  expect(girls.some(g => boys.some(b => b.id === g.id))).toBe(false)
  expect(girls.length + boys.length).toBe(studentsByGroup['g-p222'].length)
  expect(Object.keys(girls[0]).sort()).toEqual(['fullName', 'id'])
})
