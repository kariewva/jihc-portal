import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, History, ExternalLink, Pause, Play } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { useNow } from '@/hooks/useNow'
import { USE_MOCKS } from '@/services/config'
import { Modal } from '@/components/ui/Modal'
import { cn, formatDate } from '@/utils'
import { LifePhoto } from './LifePhoto'
import { demoStoryIds, photosOf, storyEntries, storyDay, type StoryEntry } from './story'

const MotionPhoto = motion.create(LifePhoto)

const copy = {
  ru: { stories: 'Истории', empty: 'Нет новых историй за последние 30 дней', previous: 'Предыдущий кадр', next: 'Следующий кадр', viewed: 'Просмотрено', demo: 'Демо-истории · фото из архива', archive: 'Архивное фото', pause: 'Пауза', play: 'Продолжить' },
  kz: { stories: 'Оқиғалар', empty: 'Соңғы 30 күнде жаңа оқиға жоқ', previous: 'Алдыңғы кадр', next: 'Келесі кадр', viewed: 'Қаралды', demo: 'Демо оқиғалар · мұрағаттағы фото', archive: 'Мұрағаттағы фото', pause: 'Кідірту', play: 'Жалғастыру' },
  en: { stories: 'Stories', empty: 'No new stories in the last 30 days', previous: 'Previous frame', next: 'Next frame', viewed: 'Viewed', demo: 'Demo stories · archive photos', archive: 'Archive photo', pause: 'Pause', play: 'Resume' },
}
const shortLabels = {
  ru: ['КТК', 'Открытие', 'Маусымашар', 'Клубы', 'ReadX', 'Autumn Cup'],
  kz: ['КТК', 'Ашылу', 'Маусымашар', 'Клубтар', 'ReadX', 'Autumn Cup'],
  en: ['KTK', 'Opening', 'Season opening', 'Clubs', 'ReadX', 'Autumn Cup'],
}
const STORY_MS = 7000

function demoStart(): string | null {
  if (!USE_MOCKS) return null
  const key = 'jihc:life:demo-story-published:v1'
  try {
    const previous = localStorage.getItem(key)
    if (previous) return previous
    const published = new Date().toISOString()
    localStorage.setItem(key, published)
    return published
  } catch { return null }
}

export function StoryRail({ posts, userId }: { posts: LifePost[]; userId: string }) {
  const { locale, t } = useI18n()
  const reduced = useReducedMotion()
  useNow(60000)
  const [demoPublishedAt] = useState(demoStart)
  const list = storyEntries(posts, demoPublishedAt)
  const key = 'jihc:life:viewed:' + userId
  const [viewed, setViewed] = useState<string[]>(() => {
    try { const data = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(data) ? data.filter(id => typeof id === 'string') : [] } catch { return [] }
  })
  const [selected, setSelected] = useState<string | null>(null)
  const [frame, setFrame] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [emptyTitle, setEmptyTitle] = useState<string | null>(null)
  const index = list.findIndex(item => item.id === selected)
  const entry = list[index]
  const post = entry?.post
  const frames = post ? photosOf(post) : []
  const displayed = frames[Math.min(frame, frames.length - 1)]
  const labels = copy[locale]
  const swipe = useRef<number | null>(null)
  const suppressClick = useRef(false)
  // Keep the familiar six topic circles, even after their story expires.
  const circles = [
    ...demoStoryIds.flatMap((id, i) => {
      const p = posts.find(p => p.id === id && p.cover)
      if (!p) return []
      return [{ post: p, item: list.find(item => item.post.id === p.id), title: shortLabels[locale][i] }]
    }),
    ...list.filter(item => !demoStoryIds.includes(item.post.id)).map(item => ({ post: item.post, item, title: item.post.title })),
  ]
  function open(item: StoryEntry, start = 0) {
    setEmptyTitle(null)
    setSelected(item.id)
    setFrame(start)
    setElapsed(0)
    setPaused(false)
    const next = [...new Set([...viewed, item.id])]
    setViewed(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* view remains usable */ }
  }
  function close() { setSelected(null); setEmptyTitle(null); setElapsed(0) }
  function move(direction: number) {
    if (!entry) return
    const next = frame + direction
    if (next >= 0 && next < frames.length) { setFrame(next); setElapsed(0); return }
    const other = list[index + direction]
    if (other) { open(other, direction < 0 ? photosOf(other.post).length - 1 : 0); return }
    if (direction > 0) close()
  }
  useEffect(() => {
    if (!entry || paused || reduced) return
    const timer = window.setInterval(() => setElapsed(value => Math.min(STORY_MS, value + 100)), 100)
    return () => window.clearInterval(timer)
  }, [entry?.id, frame, paused, reduced])
  useEffect(() => {
    if (entry && elapsed >= STORY_MS) move(1)
  }, [elapsed, entry?.id, frame])
  return <>
    <section aria-label={labels.stories} className="space-y-2">
      {circles.length ? <>
        <div className="no-scrollbar flex gap-4 overflow-x-auto py-1 sm:gap-5">
          {circles.map(({ post: p, item, title }, i) => {
            const seen = !!item && viewed.includes(item.id)
            return <button key={p.id} type="button" onClick={() => item ? open(item) : setEmptyTitle(title)}
              aria-label={p.title + (seen ? ' · ' + labels.viewed : '')}
              className="group flex w-[88px] shrink-0 flex-col items-center gap-2">
              <span className="relative grid size-[78px] place-items-center overflow-hidden rounded-full">
                {item && !seen ? <motion.span aria-hidden className="absolute inset-0 rounded-full"
                  style={{ background: 'conic-gradient(from 0deg, #214ed0 0%, #79c8ff 25%, #285eea 55%, #214ed0 70%, #d8e9ff 90%, #214ed0 100%)' }}
                  initial={{ rotate: -140 }} animate={{ rotate: reduced ? 0 : 360 }} whileHover={{ rotate: reduced ? 0 : 540 }}
                  transition={{ duration: 1.1, delay: reduced ? 0 : Math.min(i * .065, .3), ease: 'easeInOut' }} />
                  : <span className="absolute inset-0 rounded-full bg-line" />}
                <LifePhoto src={p.cover} alt="" loading="lazy" className={cn('relative size-[69px] rounded-full border-[3px] border-surface object-cover', !item && 'opacity-55')} />
              </span>
              <span className="w-full truncate text-center text-xs text-muted group-hover:text-primary">{title}</span>
            </button>
          })}
        </div>
        {list.some(item => item.demo) && <p className="px-1 text-[11px] text-muted">{labels.demo}</p>}
      </> : <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-line text-primary"><History className="size-5" /></span>
        <div><h2 className="font-semibold text-ink">{labels.stories}</h2><p className="text-xs">{labels.empty}</p></div>
      </div>}
    </section>
    <Modal open={!!entry || !!emptyTitle} onClose={close} size="lg" title={post?.title ?? emptyTitle}>
      {entry && post && displayed ? <div className="mx-auto max-w-[430px] space-y-3">
        <div className="relative isolate flex h-[min(63vh,660px)] min-h-[230px] w-full overflow-hidden rounded-[20px] bg-[#080c16] text-white"
          onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1) } }}
          onPointerDown={e => { swipe.current = e.clientX; suppressClick.current = false }}
          onPointerUp={e => { if (swipe.current !== null && Math.abs(e.clientX - swipe.current) > 45) { suppressClick.current = true; move(e.clientX < swipe.current ? 1 : -1) } swipe.current = null }}
          onPointerCancel={() => { swipe.current = null; suppressClick.current = false }}>
          <AnimatePresence initial={false} mode="sync">
            <MotionPhoto key={entry.id + '-' + frame} src={displayed} draggable={false} alt={post.title + ' · ' + (frame + 1)}
              className="absolute inset-0 size-full select-none object-contain"
              initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .18 }} />
          </AnimatePresence>
          <div className="absolute inset-x-0 top-0 z-20 bg-gradient-to-b from-black/75 to-transparent px-3 pb-6 pt-3">
            <div className="flex gap-1" aria-hidden>{frames.map((_, i) => <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"><span className="block h-full rounded-full bg-white" style={{ width: i < frame ? '100%' : i === frame ? (reduced ? 100 : elapsed / STORY_MS * 100) + '%' : '0%' }} /></span>)}</div>
            <div className="mt-3 flex items-center gap-2">
              <LifePhoto src={post.cover} alt="" className="size-9 rounded-full border border-white/60 object-cover" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{post.author}</p><p className="text-xs text-white/80">{entry.demo ? labels.archive + ' · ' + formatDate(post.publishedAt, locale, storyDay) : formatDate(entry.publishedAt, locale, storyDay)}</p></div>
              {!reduced && <button type="button" aria-label={paused ? labels.play : labels.pause} onClick={() => setPaused(v => !v)} className="grid size-9 place-items-center rounded-full bg-black/35 hover:bg-white/20">{paused ? <Play className="size-5" /> : <Pause className="size-5" />}</button>}
            </div>
          </div>
          <button type="button" aria-label={labels.previous} disabled={index === 0 && frame === 0} onClick={() => { if (!suppressClick.current) move(-1) }} className="group absolute inset-y-16 left-0 z-10 flex w-[40%] items-center px-2 disabled:cursor-default"><ChevronLeft className="size-7 rounded-full bg-black/30 p-1 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" /></button>
          <button type="button" aria-label={labels.next} onClick={() => { if (!suppressClick.current) move(1) }} className="group absolute inset-y-16 right-0 z-10 flex w-[60%] items-center justify-end px-2"><ChevronRight className="size-7 rounded-full bg-black/30 p-1 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" /></button>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 bg-gradient-to-t from-black/85 to-transparent px-4 pb-4 pt-10">
            <span className="text-xs font-medium">{entry.demo ? labels.demo : post.title}</span><span className="shrink-0 text-xs tabular-nums">{frame + 1} / {frames.length}</span>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-muted">{post.text}</p>
        {post.instagramUrl && <a href={post.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">{t.life.toInstagram}<ExternalLink className="size-3.5" /></a>}
      </div> : <p className="py-8 text-center text-sm text-muted">{labels.empty}</p>}
    </Modal>
  </>
}
