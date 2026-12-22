import { Images, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { cn, formatDate } from '@/utils'
import { LifeCover } from './LifeCover'
import { byMonth, photosOf, reelOf, storyDay } from './story'

function Mark({ post }: { post: LifePost }) {
  const count = photosOf(post).length
  if (!reelOf(post) && count < 2) return null
  return (
    <span className="tabular absolute right-2.5 bottom-2.5 flex h-8 items-center gap-1.5 rounded-full bg-black/65 px-3 text-xs font-medium text-white">
      {reelOf(post) ? (
        <Play className="size-3.5 fill-current" />
      ) : (
        <>
          <Images className="size-3.5" /> {count}
        </>
      )}
    </span>
  )
}

/** Months as headings; posters of one month hang in a row at one height, in their own proportions */
export function LifeChronicle({ posts, onOpen }: { posts: LifePost[]; onOpen: (p: LifePost) => void }) {
  const { t, locale } = useI18n()
  return (
    <div className="@container space-y-12">
      {byMonth(posts).map(({ key, stories }) => {
        const month = formatDate(stories[0].publishedAt, locale, { month: 'long', timeZone: 'Asia/Almaty' })
        const alone = stories.length === 1
        return (
          <section key={key} aria-labelledby={`life-${key}`}>
            <h3 id={`life-${key}`} className="mb-4 text-[clamp(1.75rem,4cqw,2.5rem)] leading-none font-semibold tracking-[-0.03em]">
              {month[0].toUpperCase() + month.slice(1)} <span className="tabular font-normal text-faint">{key.slice(0, 4)}</span>
            </h3>
            <ul
              className={cn(
                !alone && 'no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:scroll-px-0 md:gap-6 md:px-0',
              )}
            >
              {stories.map((p) => {
                const reel = !!reelOf(p)
                return (
                  <li key={p.id} className={cn(!alone && 'shrink-0 snap-start')}>
                    <button
                      type="button"
                      onClick={() => onOpen(p)}
                      className={cn(
                        'group block text-left',
                        alone && 'grid w-full items-center gap-5 @2xl:grid-cols-2 @2xl:gap-10',
                      )}
                    >
                      <span
                        className={cn(
                          'relative block overflow-hidden rounded-[14px] bg-[#050505]',
                          alone ? 'aspect-[4/3]' : 'h-[300px] min-w-40 @2xl:h-[min(27.5cqw,340px)]',
                          // a frame of a vertical video has empty ceiling and floor, a poster is never cropped
                          !alone && (reel || !p.cover) && 'aspect-[4/5]',
                        )}
                      >
                        {p.cover && !reel && !alone ? (
                          <img
                            src={p.cover}
                            alt=""
                            className="h-full w-auto max-w-none transition-transform duration-500 ease-out-soft group-hover:scale-[1.03]"
                          />
                        ) : (
                          <LifeCover topic={p.category} photo={p.cover} whole={!reel} className="size-full" />
                        )}
                        <Mark post={p} />
                      </span>
                      {/* w-0 + min-w-full: the caption wraps to the width of its poster */}
                      <span className={cn('block', !alone && 'mt-3 w-0 min-w-full')}>
                        <span
                          className={cn(
                            'block font-semibold tracking-[-0.015em] text-balance group-hover:text-primary',
                            alone ? 'text-[clamp(1.375rem,3.2cqw,2rem)] leading-tight' : 'text-base leading-snug',
                          )}
                        >
                          {p.title}
                        </span>
                        {alone && <span className="mt-3 block max-w-[48ch] text-[15px] leading-relaxed text-muted">{p.text}</span>}
                        <span className={cn('block text-[13px] text-muted', alone ? 'mt-4' : 'mt-1')}>
                          {formatDate(p.publishedAt, locale, storyDay)} · {t.life.categories[p.category]}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
