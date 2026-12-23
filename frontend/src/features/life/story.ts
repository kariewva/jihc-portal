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
