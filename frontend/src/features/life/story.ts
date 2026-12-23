import type { LifePost } from '@/types'

const CAMPUS = 'Asia/Almaty'

export const photosOf = (p: LifePost) => (p.cover ? [p.cover, ...(p.gallery ?? [])] : [])
/** the id of the video, when the story is a reel */
export const reelOf = (p: LifePost) => p.instagramUrl?.match(/\/reels?\/([\w-]+)/)?.[1]

export const storyDay = { day: 'numeric', month: 'long', timeZone: CAMPUS } as const
export const storyDate = { ...storyDay, year: 'numeric' } as const

/** Stories expire after 30 days; the original publication stays in the feed. */
export function recentStories(posts: LifePost[], now = Date.now()) {
  return posts.filter(p => {
    const date = Date.parse(p.publishedAt)
    return !!p.cover && !p.demo && date <= now && date >= now - 30 * 86400000
  })
}

export interface StoryEntry {
  id: string
  post: LifePost
  publishedAt: string
  demo: boolean
}

// Demo stories are explicit mock re-shares of archive photos, not new real events.
// Keep their own publish time separate from the original post date.
export const demoStoryIds = ['lp-1', 'life-ktk-reel', 'lp-2', 'life-clubs-reel', 'lp-3', 'lp-4']

export function storyEntries(posts: LifePost[], demoPublishedAt: string | null, now = Date.now()): StoryEntry[] {
  const live = recentStories(posts, now).map(post => ({ id: post.id, post, publishedAt: post.publishedAt, demo: false }))
  const demoDate = Date.parse(demoPublishedAt ?? '')
  if (!Number.isFinite(demoDate) || demoDate > now || demoDate < now - 30 * 86400000) return live
  const samples = demoStoryIds.flatMap(id => {
    const post = posts.find(p => p.id === id && !!p.cover)
    return post && !live.some(item => item.id === post.id)
      ? [{ id: 'demo-story-' + post.id, post, publishedAt: demoPublishedAt!, demo: true }] : []
  })
  return [...live, ...samples]
}
