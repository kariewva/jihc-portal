import { PostMedia } from '@/features/life/PostMedia'
import { useState } from 'react'
import { LifeAgenda } from '@/features/life/LifeAgenda'
import { BookOpen, Medal, Users, Camera, ExternalLink, Home, Music, Plus, Trash2, Trophy, CalendarHeart, type LucideIcon } from 'lucide-react'
import type { LifeCategory, LifePost } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, isInstagramLink, lifeService } from '@/services/life.service'
import { USE_MOCKS } from '@/services/config'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { cn, fmt } from '@/utils'

type Cat = LifeCategory | 'all'
const CATEGORIES: LifeCategory[] = ['achievement', 'council', 'events', 'sport', 'culture', 'study', 'dorm']

const look: Record<LifeCategory, LucideIcon> = {
  achievement: Medal,
  council: Users,
  events: CalendarHeart,
  sport: Trophy,
  culture: Music,
  study: BookOpen,
  dorm: Home,
}

const empty = { cover: '', title: '', text: '', category: 'events' as LifeCategory, instagramUrl: '' }

function NewPost({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useI18n()
  const toast = useToast()
  const [draft, setDraft] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [reading, setReading] = useState(false)
  const badLink = !!draft.instagramUrl.trim() && !isInstagramLink(draft.instagramUrl)
  const ready = !reading && draft.title.trim().length >= 5 && draft.text.trim().length >= 20 && !badLink

  const submit = async () => {
    setSaving(true)
    setError(null)
    try {
      await lifeService.createPost({ ...draft, instagramUrl: draft.instagramUrl.trim() || undefined })
      toast({ kind: 'success', title: t.life.published, text: draft.title })
      setDraft(empty)
      onCreated()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.life.newPost}
      description={t.life.newPostText}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button onClick={submit} loading={saving} disabled={!ready}>
            {t.ui.publish}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {USE_MOCKS && <Field label={t.life.cover + ' · JPG, PNG, WebP ≤ 5 MB'} htmlFor="lp-cover">
          <input id="lp-cover" type="file" accept="image/jpeg,image/png,image/webp" className="w-full text-sm file:mr-3 file:rounded-xl file:bg-ice file:px-3 file:py-2 file:text-deep"
            disabled={reading || saving} onChange={e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
                setError('JPG, PNG, WebP ≤ 5 MB')
                return
              }
              setError(null)
              setReading(true)
              const reader = new FileReader()
              reader.onload = () => setDraft(prev => ({ ...prev, cover: String(reader.result) }))
              reader.onerror = () => setError(t.common.error)
              reader.onloadend = () => setReading(false)
              reader.readAsDataURL(file)
            }} />
          {draft.cover && <div className="mt-2">
            <img className="h-36 w-full rounded-xl object-cover" src={draft.cover} alt={t.life.cover} />
            <Button variant="ghost" size="sm" onClick={() => setDraft({ ...draft, cover: '' })}>{t.life.delete}</Button>
          </div>}
        </Field>}
        <Field label={t.life.title} htmlFor="lp-title">
          <Input id="lp-title" value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </Field>
        <Field label={t.life.category} htmlFor="lp-cat">
          <Select id="lp-cat" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as LifeCategory })}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.life.categories[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.life.text} htmlFor="lp-text">
          <Textarea id="lp-text" rows={5} value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        </Field>
        <Field
          label={t.life.instagram}
          htmlFor="lp-ig"
          hint={fmt(t.life.instagramHint, { handle: INSTAGRAM_HANDLE })}
          error={badLink ? t.life.badLink : undefined}
        >
          <Input
            id="lp-ig"
            type="url"
            inputMode="url"
            placeholder="https://www.instagram.com/p/…"
            value={draft.instagramUrl}
            aria-invalid={badLink}
            onChange={(e) => setDraft({ ...draft, instagramUrl: e.target.value })}
          />
        </Field>
        {error && <p className="rounded-[12px] bg-error-soft px-3.5 py-2.5 text-[13px] text-error">{error}</p>}
      </div>
    </Modal>
  )
}

function PostCard({ p, canEdit, onDeleted, featured }: { featured: boolean; p: LifePost; canEdit: boolean; onDeleted: () => void }) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const date = new Intl.DateTimeFormat(locale === 'kz' ? 'kk' : locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Almaty',
  }).format(new Date(p.publishedAt))

  const remove = async () => {
    setBusy(true)
    try {
      await lifeService.deletePost(p.id)
      toast({ kind: 'info', title: t.life.deleted, text: p.title })
      onDeleted()
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) })
      setBusy(false)
    }
  }

  return (
    <Card className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ice text-sm font-bold text-deep">
          {p.author.replace('@','').slice(0,2).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{p.author}</p>
          <time className="text-xs text-muted" dateTime={p.publishedAt}>{date}</time>
        </div>
        <span className="rounded-lg bg-ice px-2 py-1 text-xs font-medium text-deep">{t.life.categories[p.category]}</span>
      </div>
      <PostMedia post={p} featured={featured} />
      <div className="flex flex-1 flex-col gap-2 p-4">
      <h3 className="text-base font-semibold">{p.title}</h3>
      <p className="text-[14px] leading-relaxed text-muted">{p.text}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {p.instagramUrl && (
          <a
            href={p.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
          >
            <Camera className="size-4" /> {t.life.toInstagram} <ExternalLink className="size-3.5" />
          </a>
        )}
        {canEdit &&
          (asking ? (
            <span className="ml-auto flex items-center gap-2 text-[13px]">
              {t.life.confirmDelete}
              <Button size="sm" variant="danger" loading={busy} onClick={remove}>
                {t.life.delete}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAsking(false)}>
                {t.common.cancel}
              </Button>
            </span>
          ) : (
            <Button size="sm" variant="ghost" className="ml-auto" icon={<Trash2 className="size-4" />} onClick={() => setAsking(true)}>
              {t.life.delete}
            </Button>
          ))}
      </div>
      </div>
    </Card>
  )
}

export default function LifePage() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [section, setSection] = useState<'feed' | 'agenda'>(USE_MOCKS && user?.role === 'student' ? 'agenda' : 'feed')
  const [cat, setCat] = useState<Cat>('all')
  const [creating, setCreating] = useState(false)
  const isAdmin = user?.role === 'admin'
  const posts = useAsync(() => lifeService.getPosts('all'), [])
  const available = CATEGORIES.filter(c => posts.data?.some(p => p.category === c))
  const filter = cat !== 'all' && available.includes(cat) ? cat : 'all'
  const filtered = posts.data?.filter(p => filter === 'all' || p.category === filter)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {USE_MOCKS && user?.role === 'student' && <Tabs<'feed' | 'agenda'> value={section} onChange={setSection}
          items={[{ value: 'agenda', label: t.life.agenda }, { value: 'feed', label: t.life.feed }]} />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-sm font-medium hover:bg-ice/60"
          >
            <Camera className="size-4" /> {INSTAGRAM_HANDLE} <ExternalLink className="size-4" />
          </a>
          {isAdmin && (
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              {t.life.newPost}
            </Button>
          )}
        </div>
      </div>
      {section === 'agenda' && user ? <LifeAgenda key={user.id} student={user} /> : <>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(['all', ...available] as Cat[]).map(c => {
          const Icon = c === 'all' ? null : look[c]
          return <button type="button" key={c} aria-pressed={filter === c} onClick={() => setCat(c)}
            className={cn('flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium',
              filter === c ? 'bg-primary text-white' : 'bg-surface text-muted hover:text-primary')}>
            {Icon && <Icon className="size-4" />}
            {c === 'all' ? t.life.all : t.life.categories[c]}
          </button>
        })}
      </div>
      {posts.loading && !posts.data ? (
        <Card className="p-5">
          <SkeletonRows rows={4} />
        </Card>
      ) : filtered?.length ? (
        <div className="grid gap-5 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] [&>*]:max-w-lg">
          {filtered.map((p, index) => (
            <PostCard featured={index === 0} key={p.id} p={p} canEdit={isAdmin} onDeleted={posts.reload} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Camera />} title={t.life.empty} text={t.life.emptyText} />
      )}

      {USE_MOCKS && <p className="text-xs text-muted">{t.life.demoNote}</p>}
      </>}
      <NewPost open={creating} onClose={() => setCreating(false)} onCreated={() => { setCat('all'); posts.reload() }} />
    </div>
  )
}
