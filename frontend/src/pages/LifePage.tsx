import { useState } from 'react'
import { LifeAgenda } from '@/features/life/LifeAgenda'
import { BookOpen, Camera, ExternalLink, Home, Music, Plus, Trash2, Trophy, CalendarHeart, type LucideIcon } from 'lucide-react'
import type { LifeCategory, LifePost } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, isInstagramLink, lifeService } from '@/services/life.service'
import { USE_MOCKS } from '@/services/config'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { cn, fmt, relativeTime } from '@/utils'

type Cat = LifeCategory | 'all'
const CATEGORIES: LifeCategory[] = ['events', 'sport', 'culture', 'study', 'dorm']

const look: Record<LifeCategory, { icon: LucideIcon; tone: string }> = {
  events: { icon: CalendarHeart, tone: 'bg-ice text-deep' },
  sport: { icon: Trophy, tone: 'bg-success-soft text-success' },
  culture: { icon: Music, tone: 'bg-[#f3e8ff] text-[#7c3aed]' },
  study: { icon: BookOpen, tone: 'bg-warning-soft text-warning' },
  dorm: { icon: Home, tone: 'bg-[#fde7ef] text-[#be185d]' },
}

const empty = { title: '', text: '', category: 'events' as LifeCategory, instagramUrl: '' }

function NewPost({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useI18n()
  const toast = useToast()
  const [draft, setDraft] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const badLink = !!draft.instagramUrl.trim() && !isInstagramLink(draft.instagramUrl)
  const ready = draft.title.trim().length >= 5 && draft.text.trim().length >= 20 && !badLink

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

function PostCard({ p, canEdit, onDeleted }: { p: LifePost; canEdit: boolean; onDeleted: () => void }) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const L = look[p.category]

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
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-[12px]', L.tone)}>
          <L.icon className="size-5" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          <Badge>{t.life.categories[p.category]}</Badge>
          <p className="mt-1 text-[12.5px] text-muted">
            {p.author} · {relativeTime(p.publishedAt, locale)}
          </p>
        </div>
      </div>
      <h3 className="text-[17px] leading-snug font-semibold text-balance">{p.title}</h3>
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
    </Card>
  )
}

export default function LifePage() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [cat, setCat] = useState<Cat>('all')
  const [creating, setCreating] = useState(false)
  const isAdmin = user?.role === 'admin'
  const posts = useAsync(() => lifeService.getPosts(cat), [cat])

  return (
    <div className="space-y-5">
      <Card className="flex flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white">
          <Camera className="size-6" strokeWidth={1.8} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] font-semibold">JIHC Life</h2>
          <p className="max-w-2xl text-[14px] text-muted">{t.life.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-sm font-medium hover:bg-ice/60"
          >
            {fmt(t.life.openInstagram, { handle: INSTAGRAM_HANDLE })} <ExternalLink className="size-4" />
          </a>
          {isAdmin && (
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              {t.life.newPost}
            </Button>
          )}
        </div>
      </Card>

      {USE_MOCKS && user?.role === 'student' && <LifeAgenda key={user.id} student={user.id} />}
      <Tabs<Cat>
        value={cat}
        onChange={setCat}
        items={[{ value: 'all', label: t.life.all }, ...CATEGORIES.map((c) => ({ value: c as Cat, label: t.life.categories[c] }))]}
      />

      {USE_MOCKS && <p className="text-[12.5px] text-muted">{t.life.demoNote}</p>}

      {posts.loading && !posts.data ? (
        <Card className="p-5">
          <SkeletonRows rows={4} />
        </Card>
      ) : posts.data?.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {posts.data.map((p) => (
            <PostCard key={p.id} p={p} canEdit={isAdmin} onDeleted={posts.reload} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Camera />} title={t.life.empty} text={t.life.emptyText} />
      )}

      <NewPost open={creating} onClose={() => setCreating(false)} onCreated={posts.reload} />
    </div>
  )
}
