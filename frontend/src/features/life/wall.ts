import type { LifePost } from '@/types'
import { photosOf, reelOf } from './story'

/** One picture on the wall. A story with five photos gives five tiles */
export interface Shot {
  key: string
  post: LifePost
  photo: number
  src?: string
  /** width divided by height */
  ratio: number
}

/** the vertical video frames are filled with ceiling and floor, the poster shapes stay as they are */
const REEL = 1.2
const POSTER = 0.8

export function shotsOf(posts: LifePost[], ratios: Record<string, number>): Shot[] {
  return posts.flatMap((post) => {
    const reel = !!reelOf(post)
    const photos = photosOf(post)
    return (photos.length ? photos : [undefined]).map((src, photo) => ({
      key: `${post.id}-${photo}`,
      post,
      photo,
      src,
      ratio: reel ? REEL : Math.min(1.9, Math.max(0.6, (src && ratios[src]) || POSTER)),
    }))
  })
}

/**
 * Splits tiles into rows that fill the whole width at one height, so nothing is cropped.
 * Targets alternate: a row of a few large pictures, then a row of smaller ones.
 */
export function rowsOf<T extends { ratio: number }>(tiles: T[], targets: number[]): T[][] {
  const rows: T[][] = []
  let row: T[] = []
  let sum = 0
  for (const tile of tiles) {
    const target = targets[rows.length % targets.length]
    if (row.length && Math.abs(sum - target) < Math.abs(sum + tile.ratio - target)) {
      rows.push(row)
      row = []
      sum = 0
    }
    row.push(tile)
    sum += tile.ratio
  }
  if (row.length) rows.push(row)
  return rows
}
