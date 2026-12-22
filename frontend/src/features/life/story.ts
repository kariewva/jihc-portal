import type { LifePost } from '@/types'

const CAMPUS = 'Asia/Almaty'

export const photosOf = (p: LifePost) => (p.cover ? [p.cover, ...(p.gallery ?? [])] : [])
/** the id of the video, when the story is a reel */
export const reelOf = (p: LifePost) => p.instagramUrl?.match(/\/reels?\/([\w-]+)/)?.[1]

export const storyDay = { day: 'numeric', month: 'long', timeZone: CAMPUS } as const
export const storyDate = { ...storyDay, year: 'numeric' } as const

const monthKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: CAMPUS })

/** Stories come newest first; the months keep that order */
export function byMonth(posts: LifePost[]) {
  const months = new Map<string, LifePost[]>()
  for (const p of posts) {
    const key = monthKey.format(new Date(p.publishedAt))
    months.set(key, [...(months.get(key) ?? []), p])
  }
  return [...months].map(([key, stories]) => ({ key, stories }))
}
