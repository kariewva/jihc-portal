import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { LifeCover } from './LifeCover'
import { photosOf, reelOf } from './story'

/** Photos or the video of one story, whole and uncropped */
export function PostMedia({ post, start = 0, className = 'aspect-[4/5] w-full', featured = false }: { post: LifePost; start?: number; className?: string; featured?: boolean }) {
  const { t } = useI18n()
  const [active, setActive] = useState(start)
  const [playing, setPlaying] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const reel = reelOf(post)
  const photos = photosOf(post)
  const scroll = (index: number, behavior?: ScrollBehavior) => {
    const el = track.current
    el?.scrollTo?.({ left: index * el.clientWidth, behavior })
  }
  // opens on the photo picked in the hero
  useLayoutEffect(() => scroll(start, 'instant'), [start])

  if (reel && playing)
    return (
      <iframe
        className={cn('w-full bg-[#050505]', className)}
        title={post.title}
        src={`https://www.instagram.com/reel/${reel}/embed/`}
        allow="fullscreen; encrypted-media"
        allowFullScreen
      />
    )

  const arrow =
    'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-pop transition-transform hover:scale-105'
  return (
    <div className={cn('relative overflow-hidden bg-[#050505]', className)}>
      {photos.length > 1 ? (
        <>
          <div
            className="no-scrollbar flex size-full snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth"
            ref={track}
            onScroll={(e) => {
              const el = e.currentTarget
              if (el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth))
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault()
                scroll(active + (e.key === 'ArrowRight' ? 1 : -1))
              }
            }}
            tabIndex={0}
            role="group"
            aria-label={post.title}
          >
            {photos.map((url, i) => (
              <img
                key={url}
                src={url}
                alt={`${post.title} · ${i + 1}`}
                loading={featured && i === 0 ? 'eager' : 'lazy'}
                className="size-full shrink-0 snap-center snap-always object-contain"
              />
            ))}
          </div>
          <span aria-live="polite" className="tabular absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
            {active + 1} / {photos.length}
          </span>
          {active > 0 && (
            <button type="button" className={cn(arrow, 'left-3')} aria-label={t.life.prevPhoto} onClick={() => scroll(active - 1)}>
              <ChevronLeft className="size-5" />
            </button>
          )}
          {active < photos.length - 1 && (
            <button type="button" className={cn(arrow, 'right-3')} aria-label={t.life.nextPhoto} onClick={() => scroll(active + 1)}>
              <ChevronRight className="size-5" />
            </button>
          )}
        </>
      ) : (
        <LifeCover topic={post.category} photo={post.cover} featured={featured} whole className="size-full" />
      )}
      {reel && (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="absolute inset-0 grid place-items-center bg-black/20 transition-colors hover:bg-black/35"
        >
          <span className="flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink shadow-pop">
            <Play className="size-4 fill-current" />
            {t.life.watchVideo}
          </span>
        </button>
      )}
    </div>
  )
}
