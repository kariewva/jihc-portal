import { afterEach, expect, it } from 'vitest'
import { signInDemo } from '@/test/renderScreen'
import { lifeService, resetMockLife } from '@/services/life.service'
import { contentService } from '@/services/content.service'
import { STORAGE_KEYS } from '@/services/config'
import { femaleTutor } from '@/mocks/data'

afterEach(() => { sessionStorage.clear(); resetMockLife() })

it('separates campus, boys and girls and restricts publishing by assignment', async () => {
  signInDemo('teacher')
  await expect(lifeService.getPosts('all', 'boys')).rejects.toMatchObject({ status: 403 })
  signInDemo('student')
  const campus = await lifeService.getPosts('all', 'campus')
  expect(campus.some(p => p.category === 'dorm')).toBe(false)
  expect((await lifeService.getPosts('all', 'boys')).every(p => p.channel === 'boys')).toBe(true)
  expect((await lifeService.getPosts('all', 'girls')).every(p => p.channel === 'girls')).toBe(true)
  const input = { channel: 'boys' as const, title: 'Dorm news', text: 'An evening activity for the dorm.', category: 'dorm' as const }
  await expect(lifeService.createPost(input)).rejects.toMatchObject({ status: 403 })
  signInDemo('tutor')
  await expect(lifeService.createPost({ ...input, channel: 'girls' })).rejects.toMatchObject({ status: 403 })
  await expect(lifeService.createPost({ ...input, channel: 'campus' })).rejects.toMatchObject({ status: 403 })
  const own = await lifeService.createPost(input)
  expect((await lifeService.getPosts('all', 'boys')).some(p => p.id === own.id)).toBe(true)
  expect((await lifeService.getPosts('all', 'campus')).some(p => p.id === own.id)).toBe(false)
  sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ user: femaleTutor }))
  await expect(lifeService.deletePost(own.id)).rejects.toMatchObject({ status: 403 })
  expect((await lifeService.createPost({ ...input, channel: 'girls' })).channel).toBe('girls')
}, 10000)

it('lists academic announcements separately from public events', async () => {
  signInDemo('student')
  const items = await contentService.getAnnouncements()
  expect(items.length).toBeGreaterThan(0)
  expect(items.every(a => ['academic', 'important', 'group'].includes(a.category))).toBe(true)
  expect(items.some(a => a.id === 'a-2' || a.id === 'a-6')).toBe(false)
})
