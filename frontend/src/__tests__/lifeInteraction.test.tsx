import { afterEach, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderScreen, signInDemo } from '@/test/renderScreen'
import { lifeService, resetMockLife } from '@/services/life.service'
import { recentStories, storyEntries } from '@/features/life/story'
import type { LifePost } from '@/types'
import LifePage from '@/pages/LifePage'

afterEach(() => { localStorage.clear(); sessionStorage.clear(); resetMockLife() })

it('expires stories while preserving the original posts', () => {
  const now = Date.parse('2026-12-23T12:00:00Z')
  const post = (id: string, time: number): LifePost => ({ id, title: id, cover: '/life/season.jpg', text: 'test', category: 'culture', author: 'JIHC', publishedAt: new Date(time).toISOString() })
  const all = [post('recent', now - 1000), post('old', now - 31 * 86400000), post('future', now + 1000)]
  expect(recentStories(all, now).map(p => p.id)).toEqual(['recent'])
  expect(all).toHaveLength(3)
})

it('only re-shares archive photos as explicitly labelled demo stories with their own 30-day expiry', () => {
  const now = Date.parse('2026-12-23T12:00:00Z')
  const archived: LifePost = { id: 'lp-1', title: 'Archive', text: 'Old event', cover: '/life/red-flag.jpg', category: 'culture', author: 'JIHC', publishedAt: '2026-10-01T12:00:00Z' }
  const demo = new Date(now - 1000).toISOString()
  expect(storyEntries([archived], demo, now)).toEqual([{ id: 'demo-story-lp-1', post: archived, publishedAt: demo, demo: true }])
  expect(storyEntries([archived], demo, now + 31 * 86400000)).toEqual([])
  expect(archived.publishedAt).toBe('2026-10-01T12:00:00Z')
})

it('keeps the familiar circles and opens their individual photo frames', async () => {
  signInDemo('student')
  renderScreen(<LifePage />, { locale: 'en' })
  await userEvent.click(await screen.findByRole('button', { name: /five teams/i }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByText('1 / 5')).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Next frame' }))
  expect(within(dialog).getByText('2 / 5')).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Previous frame' }))
  expect(within(dialog).getByText('1 / 5')).toBeInTheDocument()
}, 15000)

it('likes a photo on double tap without inflating the local count, and opens the dedicated agenda', async () => {
  signInDemo('student')
  renderScreen(<LifePage />, { locale: 'en' })
  const photo = await screen.findByRole('img', { name: /five teams.*1/i }, { timeout: 5000 })
  const card = photo.closest('article')!
  fireEvent.doubleClick(photo, { clientX: 100, clientY: 100 })
  expect(within(card).getByRole('button', { name: 'Unlike' })).toHaveAttribute('aria-pressed', 'true')
  fireEvent.doubleClick(photo, { clientX: 100, clientY: 100 })
  expect(within(card).getByText('1', { exact: true })).toBeInTheDocument()
  await userEvent.click(within(card).getByRole('button', { name: 'Unlike' }))
  expect(within(card).getByRole('button', { name: 'Like' })).toHaveAttribute('aria-pressed', 'false')
  await userEvent.click(screen.getByRole('button', { name: 'Events' }))
  expect(await screen.findByRole('heading', { name: 'JIHC events' })).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: /No seats left.*concert/i })).toBeDisabled()
}, 15000)

it('opens a new publication as a story and keeps it in the archive', async () => {
  signInDemo('admin')
  const post = await lifeService.createPost({ title: 'Story test today', text: 'A new campus announcement for today only.', category: 'events', photos: ['/life/cup.jpg'] })
  renderScreen(<LifePage />, { locale: 'en' })
  const story = await screen.findByRole('button', { name: post.title })
  await userEvent.click(story)
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByRole('heading', { name: post.title })).toBeInTheDocument()
  expect(within(dialog).getByText('1 / 1')).toBeInTheDocument()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(await screen.findByRole('button', { name: post.title + ' · Viewed' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: post.title, level: 3 })).toBeInTheDocument()
}, 15000)
