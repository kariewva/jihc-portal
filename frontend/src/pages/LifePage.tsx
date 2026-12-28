import { PostMedia } from '@/features/life/PostMedia'
import { StoryRail } from '@/features/life/StoryRail'
import { usePostReactions } from '@/features/life/reactions'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { LifeAgenda } from '@/features/life/LifeAgenda'
import { Bookmark, Camera, ExternalLink, Home, Plus, Trash2, Trophy, CalendarHeart, Heart, ArrowRight, X } from 'lucide-react'
import type { LifeCategory, LifeChannel, LifePost } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, isInstagramLink, lifeService, canPublishLife } from '@/services/life.service'
import { USE_MOCKS } from '@/services/config'
import { MAX_PHOTOS, PHOTO_TYPES, shrinkPhoto } from '@/services/photo'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { cn, fmt, formatDate } from '@/utils'

const CATEGORIES: LifeCategory[] = ['achievement', 'council', 'events', 'sport', 'culture', 'study', 'dorm']


const empty = { photos: [] as string[], title: '', text: '', category: 'events' as LifeCategory, instagramUrl: '' }

function NewPost({ channel, open, onClose, onCreated }: { channel: LifeChannel; open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const [draft, setDraft] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [reading, setReading] = useState(false)
  const badLink = !!draft.instagramUrl.trim() && !isInstagramLink(draft.instagramUrl)
  const ready = !reading && draft.title.trim().length >= 5 && draft.text.trim().length >= 20 && !badLink

  const add = async (files: File[]) => {
    setError(null)
    setReading(true)
    const fresh: string[] = []
    let refused = files.length > MAX_PHOTOS - draft.photos.length ? fmt(t.life.photosHint, { max: MAX_PHOTOS }) : null
    for (const file of files.slice(0, MAX_PHOTOS - draft.photos.length)) {
      try {
        fresh.push(await shrinkPhoto(file))
      } catch {
        refused = fmt(t.life.badPhoto, { name: file.name })
      }
    }
    setDraft((d) => ({ ...d, photos: [...new Set([...d.photos, ...fresh])] }))
    setError(refused)
    setReading(false)
  }

  const submit = async () => {
    setSaving(true)
    setError(null)
    try {
      await lifeService.createPost({ ...draft, channel, instagramUrl: draft.instagramUrl.trim() || undefined })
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
      description={channel === 'campus' ? t.life.newPostText : feedLabels[locale].dorm}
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
        <Field label={t.life.photos} htmlFor="lp-photos" hint={fmt(t.life.photosHint, { max: MAX_PHOTOS })}>
          <input id="lp-photos" type="file" multiple accept={PHOTO_TYPES.join(',')} disabled={reading || saving || draft.photos.length >= MAX_PHOTOS}
            className="w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-ice file:px-3 file:py-2 file:text-deep disabled:opacity-60"
            onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = '' }} />
          {draft.photos.length > 0 && <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {draft.photos.map((src, i) => <li key={src} className="relative">
              <img className="aspect-square w-full rounded-[10px] object-cover" src={src} alt={`${t.life.photo} ${i + 1}`} />
              {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[11px] text-white">{t.life.cover}</span>}
              <button type="button" aria-label={`${t.life.removePhoto} ${i + 1}`} disabled={saving} onClick={() => setDraft((d) => ({ ...d, photos: d.photos.filter((x) => x !== src) }))}
                className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-black/65 text-white hover:bg-black"><X className="size-4" /></button>
            </li>)}
          </ul>}
        </Field>
        <Field label={t.life.title} htmlFor="lp-title">
          <Input id="lp-title" value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </Field>
        <Field label={t.life.category} htmlFor="lp-cat">
          <Select id="lp-cat" value={channel === 'campus' ? draft.category : 'dorm'} onChange={(e) => setDraft({ ...draft, category: e.target.value as LifeCategory })}>
            {(channel === 'campus' ? CATEGORIES.filter(c => c !== 'dorm') : ['dorm'] as LifeCategory[]).map((c) => (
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

const socialCopy = {
  ru: { like: 'Нравится', unlike: 'Убрать лайк', likes: 'Лайки в демо', agenda: 'Афиша', allEvents: 'Смотреть всю афишу', eventText: 'Найди мероприятие и забронируй место', eventTitle: 'Ближайшие мероприятия' },
  kz: { like: 'Ұнайды', unlike: 'Лайкты алып тастау', likes: 'Демо лайктар', agenda: 'Афиша', allEvents: 'Барлық іс-шаралар', eventText: 'Іс-шараны таңдап, орын бронда', eventTitle: 'Алдағы іс-шаралар' },
  en: { like: 'Like', unlike: 'Unlike', likes: 'Demo likes', agenda: 'Events', allEvents: 'View all events', eventText: 'Find an event and reserve your spot', eventTitle: 'Upcoming events' },
}

function PostCard({ p, canEdit, onDeleted, featured, saved, onSave, liked, likes, onLike }: { saved: boolean; onSave: () => void; featured: boolean; p: LifePost; canEdit: boolean; onDeleted: () => void; liked: boolean; likes: number; onLike: (value: boolean) => void }) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const reduced = useReducedMotion()
  const social = socialCopy[locale]
  const date = formatDate(p.publishedAt, locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Almaty',
  })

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
        <span className="rounded-lg bg-ice px-2 py-1 text-xs font-medium text-deep">{p.demo ? feedLabels[locale].demo : t.life.categories[p.category]}</span>
      </div>
      {(p.cover || p.instagramUrl) && <PostMedia post={p} featured={featured} onLike={() => onLike(true)} />}
      <div className="flex flex-1 flex-col gap-2 p-4">
      <div className="flex items-center gap-2">
        <motion.button type="button" aria-pressed={liked} aria-label={liked ? social.unlike : social.like}
          onClick={() => onLike(!liked)} whileTap={reduced ? undefined : { scale: .85 }}
          animate={liked && !reduced ? { scale: [1, 1.3, 1] } : {scale: 1}}
          transition={{ type: 'spring', stiffness: 540, damping: 20 }} className="grid size-9 place-items-center rounded-full hover:bg-ice">
          <Heart className={cn('size-6 transition-colors', liked ? 'fill-primary text-primary' : 'text-muted')} />
        </motion.button>
        <span className="inline-flex items-center gap-1 text-xs text-muted" title={social.likes}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={likes} className="font-semibold tabular-nums text-ink" initial={reduced ? false : { y: 7, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -7, opacity: 0 }} transition={{ duration: .18 }}>{likes}</motion.span>
          </AnimatePresence>
        </span>
      </div>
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
        <button type="button" aria-pressed={saved} aria-label={saved ? feedLabels[locale].remove : feedLabels[locale].save} title={saved ? feedLabels[locale].remove : feedLabels[locale].save} onClick={onSave} className="ml-auto rounded-lg p-2 text-primary hover:bg-ice"><Bookmark className={cn("size-5", saved && "fill-current")} /></button>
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


const feedLabels = {
  ru: { upcoming: 'Ближайшие события', saved: 'Сохранённые', save: 'Сохранить', remove: 'Убрать из сохранённых', my: 'Моя активность', goal: 'Сохрани три интересные публикации', complete: 'Цель выполнена', progress: 'Публикации в закладках', demo: 'Демо', info: 'Новости общежития', dorm: 'Вечерние активности, события и объявления тьюторов.', plan: 'План активностей', spaces: 'Помещения', empty: 'Пока ничего не сохранено' },
  kz: { upcoming: 'Алдағы іс-шаралар', saved: 'Сақталғандар', save: 'Сақтау', remove: 'Сақталғандардан жою', my: 'Менің белсенділігім', goal: 'Үш қызықты жарияланымды сақта', complete: 'Мақсат орындалды', progress: 'Сақталған жарияланымдар', demo: 'Демо', info: 'Жатақхана жаңалықтары', dorm: 'Кешкі іс-шаралар мен тьютор хабарландырулары.', plan: 'Іс-шаралар жоспары', spaces: 'Бөлмелер', empty: 'Әзірге ештеңе сақталмаған' },
  en: { upcoming: 'Upcoming events', saved: 'Saved', save: 'Save', remove: 'Remove from saved', my: 'My activity', goal: 'Save three interesting posts', complete: 'Goal completed', progress: 'Bookmarked posts', demo: 'Demo', info: 'Dorm news', dorm: 'Evening activities, events and tutor updates.', plan: 'Activity plan', spaces: 'Spaces', empty: 'Nothing saved yet' },
}

export default function LifePage({ channel = 'campus' }: { channel?: LifeChannel }) {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const labels = feedLabels[locale]
  const social = socialCopy[locale]
  const reactions = usePostReactions(user?.id)
  const [creating, setCreating] = useState(false)
  const [onlySaved, setOnlySaved] = useState(false)
  const [showAgenda, setShowAgenda] = useState(false)
  const key = 'jihc:life:saved:' + user?.id
  const [saved, setSaved] = useState<string[]>(() => {
    try { const value = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(value) ? value.filter(id => typeof id === 'string') : [] } catch { return [] }
  })
  const canPublish = canPublishLife(user?.role, user?.gender, channel)
  const posts = useAsync(() => lifeService.getPosts('all', channel), [channel])
  const all = posts.data ?? []
  const visible = onlySaved ? all.filter(p => saved.includes(p.id)) : all
  const localSaved = all.filter(p => saved.includes(p.id)).length
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter(s => s !== id) : [...saved, id]
    setSaved(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* keep current view usable */ }
  }
  const hasAgenda = channel === 'campus' && !!user
  return <div className="mx-auto max-w-[1060px] space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      {channel !== 'campus' && <p className="text-sm text-muted">{labels.dorm}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => {setOnlySaved(false); setShowAgenda(false)}} aria-pressed={!onlySaved && !showAgenda} className={cn('rounded-xl px-3 py-2 text-sm font-semibold', !onlySaved && !showAgenda ? 'bg-ice text-deep' : 'text-muted')}>{t.life.feed}</button>
        {hasAgenda && <button type="button" onClick={() => setShowAgenda(true)} aria-pressed={showAgenda} className={cn('flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold', showAgenda ? 'bg-ice text-deep' : 'text-muted')}><CalendarHeart className="size-4" />{social.agenda}</button>}
        <button type="button" onClick={() => {setOnlySaved(true); setShowAgenda(false)}} aria-pressed={onlySaved && !showAgenda} className={cn('flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold', onlySaved && !showAgenda ? 'bg-ice text-deep' : 'text-muted')}><Bookmark className="size-4" />{labels.saved}</button>
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {channel === 'campus' && <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium"><Camera className="size-4 text-primary" /> {INSTAGRAM_HANDLE} <ExternalLink className="size-3.5" /></a>}
        {canPublish && <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>{t.life.newPost}</Button>}
      </div>
    </div>
    {showAgenda && hasAgenda && user ? <LifeAgenda key={user.id} student={user} expanded /> : <>
    {!onlySaved && posts.data && user && <StoryRail key={user.id + channel} posts={all} userId={user.id} />}
    {hasAgenda && !onlySaved && <button type="button" onClick={() => setShowAgenda(true)} className="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-primary/15 bg-gradient-to-r from-ice to-surface px-4 py-4 text-left hover:border-primary/40 sm:px-5">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-white"><CalendarHeart className="size-6" /></span>
      <span className="min-w-0 flex-1"><strong className="block text-base text-ink">{social.eventTitle}</strong><span className="text-sm text-muted">{social.eventText}</span></span>
      <span className="flex basis-full items-center gap-2 pl-15 text-sm font-semibold text-primary sm:basis-auto sm:pl-0">{social.allEvents}<ArrowRight className="size-4" /></span>
    </button>}
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.48fr)_minmax(16rem,1fr)] lg:items-start">
      <section className="min-w-0 space-y-5">
        {posts.loading && !posts.data ? <Card className="p-5"><SkeletonRows rows={4} /></Card> :
          posts.error ? <ErrorState message={t.common.error} onRetry={posts.reload} /> :
          visible.length ? visible.map((p,index) => <article key={p.id} id={'life-'+p.id} tabIndex={-1} className="scroll-mt-24 outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[18px]">
            <PostCard p={p} featured={!index} canEdit={user?.role === 'admin' || (canPublish && !!p.authorId && p.authorId === user?.id)}
              onDeleted={posts.reload} saved={saved.includes(p.id)} onSave={() => toggle(p.id)}
              liked={reactions.liked(p.id)} likes={reactions.count(p.id)} onLike={value => reactions.setLiked(p.id, value)} />
          </article>) : <EmptyState icon={onlySaved ? <Bookmark /> : <Camera />} title={onlySaved ? labels.empty : t.life.empty} text={onlySaved ? '' : t.life.emptyText} />}
        {USE_MOCKS && channel === 'campus' && <p className="text-xs text-muted">{t.life.demoNote}</p>}
      </section>
      <aside id="life-upcoming" className="scroll-mt-24 space-y-4">
        {channel === 'campus' && user && <LifeAgenda key={user.id} student={user} />}
        {channel !== 'campus' && <Card className="space-y-3 p-5"><h2 className="font-semibold">{labels.info}</h2>
          <Link to="/app/activities" className="flex items-center gap-2 rounded-xl bg-ice p-3 text-sm font-medium text-deep"><CalendarHeart className="size-4" />{labels.plan}</Link>
          <Link to="/app/spaces" className="flex items-center gap-2 rounded-xl bg-ice p-3 text-sm font-medium text-deep"><Home className="size-4" />{labels.spaces}</Link>
        </Card>}
        {channel === 'campus' && user?.role === 'student' && <Card className="space-y-3 p-5">
          <h2 className="flex items-center gap-2 font-semibold"><Trophy className="size-5 text-primary" />{labels.my}</h2>
          <p className="text-sm text-muted">{localSaved >= 3 ? labels.complete : labels.goal}</p>
          <div className="flex items-center justify-between text-xs text-muted"><span>{labels.progress}</span><strong className="text-deep">{Math.min(localSaved,3)}/3</strong></div>
          <div className="h-2 overflow-hidden rounded-full bg-line-soft"><div className="h-full rounded-full bg-primary transition-[width]" style={{width: Math.min(localSaved / 3,1)*100 + '%'}} /></div>
          {localSaved >= 3 && <p className="text-sm font-medium text-success">{labels.complete}</p>}
        </Card>}
      </aside>
    </div>
    </>}
    <NewPost key={channel} channel={channel} open={creating} onClose={() => setCreating(false)} onCreated={() => {setOnlySaved(false); posts.reload()}} />
  </div>
}
