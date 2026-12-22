import { useRef, useState } from 'react'
import { ArrowDown, Camera, ExternalLink, Plus } from 'lucide-react'
import type { LifeCategory } from '@/types'
import { LifeAgenda } from '@/features/life/LifeAgenda'
import { LifeChronicle } from '@/features/life/LifeChronicle'
import { LifeHero } from '@/features/life/LifeHero'
import { StoryViewer, type OpenStory } from '@/features/life/StoryViewer'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, isInstagramLink, lifeService } from '@/services/life.service'
import { USE_MOCKS } from '@/services/config'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { cn, fmt } from '@/utils'

type Cat = LifeCategory | 'all'
const CATEGORIES: LifeCategory[] = ['achievement', 'council', 'events', 'sport', 'culture', 'study', 'dorm']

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

export default function LifePage() {
  const { t } = useI18n()
  const { user } = useAuth()
  const [cat, setCat] = useState<Cat>('all')
  const [creating, setCreating] = useState(false)
  const [story, setStory] = useState<OpenStory | null>(null)
  const agenda = useRef<HTMLDivElement>(null)
  const isAdmin = user?.role === 'admin'
  const showAgenda = USE_MOCKS && user?.role === 'student'
  const posts = useAsync(() => lifeService.getPosts('all'), [])
  const [lead, ...rest] = posts.data ?? []
  const available = CATEGORIES.filter((c) => posts.data?.some((p) => p.category === c))
  const filter = cat !== 'all' && available.includes(cat) ? cat : 'all'
  // the newest story is already on the stage, so the full list starts from the next one
  const chronicle = filter === 'all' ? rest : (posts.data ?? []).filter((p) => p.category === filter)

  return (
    <div className="space-y-12">
      {isAdmin && (
        <div className="mb-5 flex justify-end">
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            {t.life.newPost}
          </Button>
        </div>
      )}

      {posts.error ? (
        <ErrorState message={t.common.error} onRetry={posts.reload} />
      ) : !posts.data ? (
        <div className="skeleton h-[min(70vh,500px)] rounded-[22px]" />
      ) : lead ? (
        <LifeHero
          key={lead.id}
          post={lead}
          onOpen={(photo) => setStory({ post: lead, photo })}
          action={
            showAgenda && (
              <Button
                variant="ghost"
                className="border border-white/30 text-white hover:bg-white/10 hover:text-white"
                iconRight={<ArrowDown className="size-4" />}
                onClick={() => agenda.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
              >
                {t.life.categories.events}
              </Button>
            )
          }
        />
      ) : (
        <EmptyState icon={<Camera />} title={t.life.empty} text={t.life.emptyText} />
      )}

      {showAgenda && user && (
        <div ref={agenda} className="scroll-mt-24">
          <LifeAgenda key={user.id} student={user} />
        </div>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="life-chronicle" className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 id="life-chronicle" className="text-lg font-semibold">
              {t.life.chronicle}
            </h2>
            <div className="no-scrollbar flex gap-1 overflow-x-auto">
              {(['all', ...available] as Cat[]).map((c) => (
                <button
                  type="button"
                  key={c}
                  aria-pressed={filter === c}
                  onClick={() => setCat(c)}
                  className={cn(
                    'h-10 shrink-0 rounded-[10px] px-3.5 text-sm font-medium transition-colors',
                    filter === c ? 'bg-ink text-white' : 'text-muted hover:bg-ice hover:text-ink',
                  )}
                >
                  {c === 'all' ? t.life.all : t.life.categories[c]}
                </button>
              ))}
            </div>
          </div>
          <LifeChronicle posts={chronicle} onOpen={(post) => setStory({ post, photo: 0 })} />
        </section>
      )}

      <a
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line pt-8"
      >
        <span className="text-[15px] text-muted">{t.life.moreInstagram}</span>
        <span className="flex items-center gap-2 text-[clamp(1.5rem,4vw,2.25rem)] font-semibold tracking-[-0.03em] group-hover:text-primary">
          {INSTAGRAM_HANDLE} <ExternalLink className="size-6" strokeWidth={1.8} />
        </span>
      </a>

      <StoryViewer
        story={story}
        canEdit={isAdmin}
        onClose={() => setStory(null)}
        onDeleted={() => {
          setStory(null)
          posts.reload()
        }}
      />
      <NewPost
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={() => {
          setCat('all')
          posts.reload()
        }}
      />
    </div>
  )
}
