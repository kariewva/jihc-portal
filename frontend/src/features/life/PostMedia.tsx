import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { LifeCover } from './LifeCover'

export function PostMedia({ post, featured }: { post: LifePost; featured: boolean }) {
  const { locale } = useI18n()
  const [prev, next, play] = {
    ru: ['Предыдущее фото', 'Следующее фото', 'Смотреть видео'],
    kz: ['Алдыңғы фото', 'Келесі фото', 'Видео көру'],
    en: ['Previous photo', 'Next photo', 'Watch video'],
  }[locale]
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(false)
  const track = useRef<HTMLDivElement>(null)
  const reel = post.instagramUrl?.match(/\/reels?\/([\w-]+)/)?.[1]
  const photos = post.cover ? [post.cover, ...(post.gallery ?? [])] : []
  function scroll(index: number) {
    const el = track.current
    if (el) el.scrollTo({ left: index * el.clientWidth })
  }
  const arrow = 'absolute top-1/2 -translate-y-1/2 rounded-full bg-surface/95 p-2 text-ink shadow-md hover:bg-surface'
  if (reel && playing) return <iframe className="h-[min(70vh,640px)] w-full" title={post.title}
    src={'https://www.instagram.com/reel/' + reel + '/embed/'} allow="fullscreen; encrypted-media" allowFullScreen />
  return <div className="relative overflow-hidden bg-ice">
    {photos.length > 1 ? <>
      <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto motion-safe:scroll-smooth"
        ref={track} onScroll={e => {
          const el = e.currentTarget
          setActive(Math.round(el.scrollLeft / el.clientWidth))
        }} onKeyDown={e => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            scroll(active + (e.key === 'ArrowRight' ? 1 : -1))
          }
        }} tabIndex={0} aria-label={post.title}>
        {photos.map((url, i) => <img key={url} src={url} alt={post.title + ' · ' + (i+1)}
          loading={featured && !i ? 'eager' : 'lazy'} className="aspect-[4/5] max-h-[62vh] w-full shrink-0 snap-center snap-always object-contain" />)}
      </div>
      <span aria-live="polite" className="absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">{active+1} / {photos.length}</span>
      {active > 0 && <button className={arrow + ' left-3'} aria-label={prev} onClick={() => scroll(active-1)}><ChevronLeft className="size-4" /></button>}
      {active < photos.length-1 && <button className={arrow + ' right-3'} aria-label={next} onClick={() => scroll(active+1)}><ChevronRight className="size-4" /></button>}
    </> : <LifeCover topic={post.category} photo={post.cover} featured={featured} className="aspect-[4/5] max-h-[62vh] w-full" />}
    {reel && <button onClick={() => setPlaying(true)} aria-label={play}
      className="absolute inset-0 grid place-items-center bg-black/20 hover:bg-black/30">
      <span className="flex items-center gap-2 rounded-full bg-surface px-4 py-3 text-sm font-semibold text-primary shadow-lg"><Play className="size-4 fill-current" />{play}</span>
    </button>}
  </div>
}
