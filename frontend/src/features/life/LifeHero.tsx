import { useState, type ReactNode } from 'react'
import { Images, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { Button } from '@/components/ui/Button'
import { cn, formatDate } from '@/utils'
import { LifeCover } from './LifeCover'
import { photosOf, reelOf, storyDay } from './story'

/** The newest story on a black stage: the college's posters are shot on black and melt into it */
export function LifeHero({ post, onOpen, action }: { post: LifePost; onOpen: (photo: number) => void; action?: ReactNode }) {
  const { t, locale } = useI18n()
  const [active, setActive] = useState(0)
  const photos = photosOf(post)
  const reel = reelOf(post)

  return (
    <section aria-labelledby="life-lead" className="@container overflow-hidden rounded-[22px] bg-[#050505] text-white">
      <div className="grid @3xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <button
          type="button"
          onClick={() => onOpen(active)}
          aria-label={`${reel ? t.life.watchVideo : t.life.openPhotos}: ${post.title}`}
          className="relative aspect-square overflow-hidden focus-visible:-outline-offset-4 @3xl:order-2 @3xl:max-h-[620px] @3xl:w-full"
        >
          {photos.length ? (
            photos.map((src, i) => (
              <img
                key={src}
                src={src}
                alt=""
                className={cn(
                  'absolute inset-0 size-full object-cover transition-[opacity,scale] duration-500 ease-out-soft',
                  i === active ? 'scale-100 opacity-100' : 'scale-[1.06] opacity-0',
                )}
              />
            ))
          ) : (
            <LifeCover topic={post.category} featured className="size-full" />
          )}
        </button>

        <div className="flex min-w-0 flex-col p-6 @3xl:p-10">
          <p className="text-sm text-white/65">
            {formatDate(post.publishedAt, locale, storyDay)} · {t.life.categories[post.category]}
          </p>
          <h2
            id="life-lead"
            className="mt-3 text-[clamp(2rem,4.8cqw,3.5rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance @3xl:mt-5"
          >
            {post.title}
          </h2>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-white/75">{post.text}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="outline"
              className="border-white bg-white hover:border-white hover:bg-white/90"
              icon={reel ? <Play className="size-4 fill-current" /> : <Images className="size-4" />}
              onClick={() => onOpen(active)}
            >
              {reel ? t.life.watchVideo : t.life.openPhotos}
            </Button>
            {action}
          </div>
          {photos.length > 1 && (
            <div className="mt-8 grid max-w-[420px] auto-cols-fr grid-flow-col gap-2 @3xl:mt-auto @3xl:pt-6">
              {photos.slice(0, 6).map((src, i) => (
                <button
                  type="button"
                  key={src}
                  aria-label={`${t.life.photo} ${i + 1}`}
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                  className={cn(
                    'aspect-square overflow-hidden rounded-[10px] transition-opacity duration-200',
                    i === active ? 'opacity-100 ring-2 ring-white' : 'opacity-55 hover:opacity-100',
                  )}
                >
                  <img src={src} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
