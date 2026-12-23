import { useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, History, ExternalLink } from 'lucide-react'
import type { LifePost } from '@/types'
import { useI18n } from '@/locales'
import { useNow } from '@/hooks/useNow'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { cn, formatDate } from '@/utils'
import { PostMedia } from './PostMedia'
import { recentStories, storyDay } from './story'

const copy = {
  ru: { stories: 'Истории', empty: 'Нет новых историй за последние 30 дней', previous: 'Предыдущая история', next: 'Следующая история', viewed: 'Просмотрено' },
  kz: { stories: 'Оқиғалар', empty: 'Соңғы 30 күнде жаңа оқиға жоқ', previous: 'Алдыңғы оқиға', next: 'Келесі оқиға', viewed: 'Қаралды' },
  en: { stories: 'Stories', empty: 'No new stories in the last 30 days', previous: 'Previous story', next: 'Next story', viewed: 'Viewed' },
}

export function StoryRail({ posts, userId, onLike }: { posts: LifePost[]; userId: string; onLike: (id: string) => void }) {
  const { locale, t } = useI18n()
  const reduced = useReducedMotion()
  useNow(60000)
  const list = recentStories(posts)
  const key = 'jihc:life:viewed:' + userId
  const [viewed, setViewed] = useState<string[]>(() => {
    try { const data = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(data) ? data.filter(id => typeof id === 'string') : [] } catch { return [] }
  })
  const [selected, setSelected] = useState<string | null>(null)
  const index = list.findIndex(p => p.id === selected)
  const post = list[index]
  const labels = copy[locale]
  function open(p: LifePost) {
    setSelected(p.id)
    const next = [...new Set([...viewed, p.id])]
    setViewed(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* demo remains usable */ }
  }
  return <>
    <section aria-label={labels.stories} className="space-y-2">
      {list.length ? <div className="no-scrollbar flex gap-4 overflow-x-auto py-1 sm:gap-5">
        {list.map((p, i) => <button key={p.id} type="button" onClick={() => open(p)}
          aria-label={p.title + (viewed.includes(p.id) ? ' · ' + labels.viewed : '')}
          className="group flex w-[88px] shrink-0 flex-col items-center gap-2">
          <span className="relative grid size-[78px] place-items-center overflow-hidden rounded-full">
            <motion.span aria-hidden className="absolute inset-0 rounded-full"
              style={{ background: viewed.includes(p.id) ? 'var(--color-line)' : 'conic-gradient(from 0deg, #214ed0, #79c8ff, #285eea, #214ed0)' }}
              initial={{ rotate: 0 }} animate={{ rotate: reduced ? 0 : 360 }} whileHover={{ rotate: reduced ? 0 : 540 }}
              transition={{ duration: .95, delay: reduced ? 0 : Math.min(i * .055, .28), ease: 'easeInOut' }} />
            <img src={p.cover} alt="" loading="lazy" className="relative size-[69px] rounded-full border-[3px] border-surface object-cover" />
          </span>
          <span className="w-full truncate text-center text-xs text-muted group-hover:text-primary">{p.title}</span>
        </button>)}
      </div> : <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-muted">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-line text-primary"><History className="size-5" /></span>
        <div><h2 className="font-semibold text-ink">{labels.stories}</h2><p className="text-xs">{labels.empty}</p></div>
      </div>}
    </section>
    <Modal open={!!post} onClose={() => setSelected(null)} size="lg" title={post?.title}
      description={post && post.author + ' · ' + formatDate(post.publishedAt, locale, storyDay)}>
      {post && <div className="mx-auto max-w-[460px] space-y-3">
        <div className="flex gap-1" aria-hidden>{list.map((p, i) => <span key={p.id} className={cn('h-1 flex-1 rounded-full', i <= index ? 'bg-primary' : 'bg-line')} />)}</div>
        <PostMedia key={post.id} post={post} onLike={() => onLike(post.id)} className="aspect-[4/5] max-h-[55vh] w-full rounded-2xl" />
        <p className="text-sm leading-relaxed text-muted">{post.text}</p>
        {post.instagramUrl && <a href={post.instagramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">{t.life.toInstagram}<ExternalLink className="size-3.5" /></a>}
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" disabled={index === 0} aria-label={labels.previous} onClick={() => open(list[index - 1])}><ChevronLeft className="size-5" /></Button>
          <span className="text-xs tabular-nums text-muted">{index + 1} / {list.length}</span>
          <Button variant="outline" size="sm" disabled={index === list.length - 1} aria-label={labels.next} onClick={() => open(list[index + 1])}><ChevronRight className="size-5" /></Button>
        </div>
      </div>}
    </Modal>
  </>
}
