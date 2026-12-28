import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { LifeCover } from './LifeCover'
import { LifePhoto } from './LifePhoto'
import { photosOf, reelOf } from './story'
import { HeartBurst, type Burst } from './HeartBurst'

/** Photos or the video of one story, whole and uncropped */
export function PostMedia({ post, start = 0, className = 'aspect-[4/5] w-full', featured = false, onLike }: { post: LifePost; start?: number; className?: string; featured?: boolean; onLike?: () => void }) {
  const { t } = useI18n()
  const [active, setActive] = useState(start)
  const [playing, setPlaying] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const [bursts, setBursts] = useState<Burst[]>([])
  const nextId = useRef(0)
  const touch = useRef<{ x: number; y: number; time: number } | null>(null)
  const down = useRef<{ x: number; y: number } | null>(null)
  const lastTouchBurst = useRef(0)
  const reel = reelOf(post)
  const photos = photosOf(post)
  function burst(el: HTMLElement, x: number, y: number) {
    if (!onLike) return
    const r = el.getBoundingClientRect()
    setBursts(b => [...b.slice(-3), { id: nextId.current++, x: x - r.left, y: y - r.top }])
    onLike()
  }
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
    <div className={cn('relative touch-manipulation overflow-hidden bg-[#050505]', className)}
      onDoubleClick={e => { if (!reel && Date.now() - lastTouchBurst.current > 500 && !(e.target as HTMLElement).closest('button')) burst(e.currentTarget, e.clientX, e.clientY) }}
      onPointerDown={e => { if (e.pointerType === 'touch' && !(e.target as HTMLElement).closest('button')) down.current = { x: e.clientX, y: e.clientY } }}
      onPointerCancel={() => { down.current = null; touch.current = null }}
      onPointerUp={e => {
        if (!onLike || reel || e.pointerType !== 'touch' || !down.current) return
        const origin = down.current
        down.current = null
        if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 16) { touch.current = null; return }
        const previous = touch.current
        const now = Date.now()
        if (previous && now - previous.time < 350 && Math.hypot(previous.x - e.clientX, previous.y - e.clientY) < 40) {
          burst(e.currentTarget, e.clientX, e.clientY); touch.current = null; lastTouchBurst.current = now
        } else touch.current = { x: e.clientX, y: e.clientY, time: now }
      }}>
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
              <LifePhoto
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
      {bursts.map(b => <HeartBurst key={b.id} {...b} onDone={() => setBursts(items => items.filter(item => item.id !== b.id))} />)}
    </div>
  )
}
