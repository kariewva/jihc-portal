import { studyCopy } from '@/features/study/copy'
import { readNoticePrefs, saveNoticePrefs, type NoticePrefs } from '@/features/study/model'
import { ErrorState } from '@/components/ui/Feedback'
import { tutorService } from '@/services/tutor.service'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, Search } from 'lucide-react'
import type { Announcement, AnnouncementCategory } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { call } from '@/services/core.service'
import { contentService } from '@/services/content.service'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/shared/Avatar'
import { useI18n } from '@/locales'
import { categoryLabel } from '@/locales/enums'
import { cn, fmt, formatDate, relativeTime } from '@/utils'
import type { Dictionary } from '@/locales/ru'

type Cat = AnnouncementCategory | 'all'
const cats: Cat[] = ['all', 'important', 'academic', 'group']

function Meta({ a }: { a: Announcement }) {
  const { t, locale } = useI18n()
  return (
    <p className="text-[14px] font-normal tracking-normal text-muted">
      {(a.pinned || a.category === 'important') && <span className="font-medium text-error">{a.pinned ? t.announcements.pinned : categoryLabel[locale][a.category]}, </span>}
      {!(a.pinned || a.category === 'important') && `${categoryLabel[locale][a.category]}, `}
      {a.audience}, {relativeTime(a.publishedAt, locale)}
    </p>
  )
}

function Author({ a }: { a: Announcement }) {
  return (
    <div className="flex items-center gap-2.5">
      <Avatar name={a.author.name} size={28} />
      <div className="min-w-0 text-[12.5px] leading-tight">
        <p className="truncate font-medium text-ink">{a.author.name}</p>
        <p className="truncate text-muted">{a.author.position}</p>
      </div>
    </div>
  )
}

const makeSchema = (t: Dictionary) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(5, fmt(t.announcements.minChars, { n: 5 }))
      .max(120),
    body: z
      .string()
      .trim()
      .min(20, fmt(t.announcements.minChars, { n: 20 })),
    category: z.enum(['important', 'group', 'academic']),
    audience: z.string().min(1),
    pinned: z.boolean(),
  })
type FormValues = z.infer<ReturnType<typeof makeSchema>>

function CreateAnnouncement({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (a: Announcement) => void }) {
  const { t, locale } = useI18n()
  const schema = useMemo(() => makeSchema(t), [t])
  const { user } = useAuth()
  const isTutor = user?.role === 'tutor'
  const isDeputy = user?.role === 'deputy' || user?.role === 'director'
  const assigned = useAsync(() => (isTutor ? tutorService.getTutorGroups() : Promise.resolve([])), [user?.id])
  const groups = useAsync(async () => (isTutor ? [] : call('groupPicker')), [isTutor])
  const audiences = isTutor
    ? (assigned.data ?? []).map((g) => g.name)
    : [t.announcements.allStudents, t.announcements.everyone, ...(groups.data ?? []).map((g) => g.name), t.ui.teachers]
  const toast = useToast()
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', body: '', category: isTutor ? 'group' : 'academic', audience: isTutor ? '' : t.announcements.allStudents, pinned: false },
  })
  const submit = handleSubmit(async (v) => {
    try {
      const a = await contentService.createAnnouncement(v)
      onCreated(a)
      toast({ kind: 'success', title: t.announcements.published, text: t.announcements.publishedText })
      reset()
      onClose()
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : t.common.error })
    }
  })
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.announcements.newTitle}
      description={t.announcements.newText}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button onClick={submit} loading={isSubmitting}>
            {t.ui.publish}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label={t.announcements.title} htmlFor="an-title" error={errors.title?.message} className="sm:col-span-2">
          <Input id="an-title" aria-invalid={!!errors.title} {...register('title')} />
        </Field>
        <Field label={t.announcements.category} htmlFor="an-cat">
          <Select id="an-cat" {...register('category')}>
            {cats
              .filter((c) => c !== 'all' && (!isDeputy || c !== 'group'))
              .map((c) => (
                <option key={c} value={c}>
                  {categoryLabel[locale][c]}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t.announcements.audience} htmlFor="an-aud">
          <Select id="an-aud" {...register('audience')}>
            {isTutor && (
              <option disabled value="">
                {t.announcements.audience}
              </option>
            )}
            {audiences.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </Select>
        </Field>
        <Field label={t.announcements.text} htmlFor="an-body" error={errors.body?.message} className="sm:col-span-2">
          <Textarea id="an-body" rows={5} aria-invalid={!!errors.body} {...register('body')} />
        </Field>
        <Checkbox checked={watch('pinned')} onChange={(v) => setValue('pinned', v)} label={t.announcements.pin} className="sm:col-span-2" />
      </form>
    </Modal>
  )
}

export default function AnnouncementsPage() {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [cat, setCat] = useState<Cat>('all')
  const [q, setQ] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(q)
  const [creating, setCreating] = useState(params.get('new') === '1')
  const canCreate = user?.role === 'teacher' || user?.role === 'admin' || user?.role === 'deputy' || user?.role === 'director'

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q), 250)
    return () => clearTimeout(id)
  }, [q])

  const w = studyCopy[locale]
  const userId = user?.id ?? 'guest'
  const [selection, setSelection] = useState<'all' | 'unread' | 'saved'>('all')
  const [prefs, setPrefs] = useState(() => readNoticePrefs(userId))
  const [storageError, setStorageError] = useState(false)
  useEffect(() => { setPrefs(readNoticePrefs(userId)) }, [userId])
  const updatePrefs = (next: NoticePrefs) => {
    try { saveNoticePrefs(userId, next); setPrefs(next); setStorageError(false) } catch { setStorageError(true) }
  }
  const { data: raw, loading, reload, error } = useAsync(() => contentService.getAnnouncements({ category: 'all' }), [])
  const source = (raw ?? []).filter(a => cats.includes(a.category))
  const data = source.filter(a => (cat === 'all' || a.category === cat) &&
    (!debounced || [a.title,a.body,a.excerpt,a.author.name].join(' ').toLowerCase().includes(debounced.toLowerCase())) &&
    (selection === 'all' || (selection === 'unread' ? !prefs.read.includes(a.id) : prefs.saved.includes(a.id))))
  const openId = params.get('id')
  const open = source.find((a) => a.id === openId) ?? null
  const list = [...(data ?? [])].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))

  const show = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) {
      next.set('id', id)
      if (!prefs.read.includes(id)) updatePrefs({ ...prefs, read: [...prefs.read, id] })
    }
    else next.delete('id')
    setParams(next, { replace: true })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs<Cat> value={cat} onChange={setCat} items={cats.map((c) => ({ value: c, label: categoryLabel[locale][c] }))} />
        <div className="flex gap-2">
          <div className="flex-1 lg:w-72">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.announcements.searchPh} icon={<Search />} />
          </div>
          {canCreate && (
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              <span className="hidden sm:inline">{t.ui.create}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={w.statusAll} value={selection} onChange={e => setSelection(e.target.value as typeof selection)}>
          <option value="all">{w.noticeAll}</option><option value="unread">{w.unread} ({source.filter(a => !prefs.read.includes(a.id)).length})</option><option value="saved">{w.bookmarks}</option>
        </Select>
        <Button size="sm" variant="outline" onClick={() => updatePrefs({...prefs,read:[...new Set([...prefs.read,...source.map(a=>a.id)])]})}>{w.markRead}</Button>
        <span className="text-xs text-muted">{w.noticeLocal}</span>
        {storageError && <span role="alert" className="text-error text-xs">{w.failure}</span>}
      </div>
      {error ? <ErrorState message={t.common.error} onRetry={reload}/> : loading ? (
        <SkeletonRows rows={5} />
      ) : !data?.length ? (
        <EmptyState title={t.ui.nothingFound} text={t.announcements.notFoundText} />
      ) : (
        <ul className="max-w-3xl">
          {list.map((a) => (
            <li key={a.id} className="border-b border-line">
              <button onClick={() => show(a.id)} className="group block w-full py-5 text-left">
                <Meta a={a} />{!prefs.read.includes(a.id) && <span className="text-xs font-semibold text-primary">{w.new}</span>}
                <h2 className={cn('mt-1.5 leading-snug font-semibold tracking-[-0.02em] group-hover:text-primary', a.pinned ? 'text-[26px]' : 'text-[19px]')}>{a.title}</h2>
                <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-muted">{a.excerpt}</p>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!open} onClose={() => show(null)} size="lg" title={open ? <Meta a={open} /> : undefined}>
        {open && (
          <article>
            <h2 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.03em]">{open.title}</h2>
            <p className="mt-1 text-[13px] text-muted">{formatDate(open.publishedAt, locale, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <p className="mt-5 text-[15px] leading-[1.7] text-ink">{open.body}</p>
            <div className="mt-6 border-t border-line-soft pt-4">
              <Author a={open} />
            </div>
            <div className="mt-4 flex gap-2 flex-wrap">
              <Button variant="outline" onClick={() => updatePrefs({...prefs,read:[...new Set([...prefs.read,open.id])],saved:prefs.saved.includes(open.id)?prefs.saved.filter(id=>id!==open.id):[...prefs.saved,open.id]})}>{prefs.saved.includes(open.id)?w.unsave:w.save}</Button>
              {!prefs.read.includes(open.id) && <Button variant="outline" onClick={()=>updatePrefs({...prefs,read:[...prefs.read,open.id]})}>{w.markRead}</Button>}
            </div>
          </article>
        )}
      </Modal>

      {canCreate && <CreateAnnouncement open={creating} onClose={() => { setCreating(false); if (params.has('new')) {const next = new URLSearchParams(params); next.delete('new'); setParams(next,{replace:true})} }} onCreated={() => reload()} />}
    </div>
  )
}

