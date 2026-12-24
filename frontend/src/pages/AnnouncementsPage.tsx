import { tutorService } from '@/services/tutor.service'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { Pin, Plus, Search, Users } from 'lucide-react'
import type { Announcement, AnnouncementCategory } from '@/types'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { call } from '@/services/core.service'
import { contentService } from '@/services/content.service'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, Skeleton } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/shared/Avatar'
import { AnnouncementCover } from '@/features/announcements/AnnouncementCover'
import { useI18n } from '@/locales'
import { categoryLabel } from '@/locales/enums'
import { cn, fmt, formatDate, relativeTime } from '@/utils'
import type { Dictionary } from '@/locales/ru'

type Cat = AnnouncementCategory | 'all'
const cats: Cat[] = ['all', 'important', 'academic', 'group']
const catTone = { important: 'error', news: 'primary', group: 'warning', academic: 'neutral', event: 'success' } as const

function Meta({ a }: { a: Announcement }) {
  const { t, locale } = useI18n()
  return (
    <div className="flex flex-wrap items-center gap-2">
      {a.pinned && (
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-error">
          <Pin className="size-3.5" /> {t.announcements.pinned}
        </span>
      )}
      <Badge tone={catTone[a.category]}>{categoryLabel[locale][a.category]}</Badge>
      <span className="inline-flex items-center gap-1 text-[12px] text-muted">
        <Users className="size-3.5" /> {a.audience}
      </span>
      <span className="text-[12px] text-faint">· {relativeTime(a.publishedAt, locale)}</span>
    </div>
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
    title: z.string().trim().min(5, fmt(t.announcements.minChars, { n: 5 })).max(120),
    body: z.string().trim().min(20, fmt(t.announcements.minChars, { n: 20 })),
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
  const assigned = useAsync(() => isTutor ? tutorService.getTutorGroups() : Promise.resolve([]), [user?.id])
  const groups = useAsync(async () => isTutor ? [] : call('groupPicker'), [isTutor])
  const audiences = isTutor ? (assigned.data ?? []).map(g => g.name) : [t.announcements.allStudents, t.announcements.everyone, ...(groups.data ?? []).map(g => g.name), t.ui.teachers]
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
    const a = await contentService.createAnnouncement(v)
    onCreated(a)
    toast({ kind: 'success', title: t.announcements.published, text: t.announcements.publishedText })
    reset()
    onClose()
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
              .filter((c) => c !== 'all')
              .map((c) => (
                <option key={c} value={c}>
                  {categoryLabel[locale][c]}
                </option>
              ))}
          </Select>
        </Field>
        <Field label={t.announcements.audience} htmlFor="an-aud">
          <Select id="an-aud" {...register('audience')}>
            {isTutor && <option disabled value="">{t.announcements.audience}</option>}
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
  const canCreate = user?.role === 'teacher' || user?.role === 'admin'

  useEffect(() => {
    const id = setTimeout(() => setDebounced(q), 250)
    return () => clearTimeout(id)
  }, [q])

  const { data, loading, reload } = useAsync(() => contentService.getAnnouncements({ category: cat, search: debounced }), [cat, debounced])
  const openId = params.get('id')
  const open = data?.find((a) => a.id === openId) ?? null
  const featured = !debounced && cat === 'all' ? data?.find((a) => a.pinned) : undefined
  const rest = (data ?? []).filter((a) => a !== featured)

  const show = (id: string | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('id', id)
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-72 rounded-[18px]" />
          ))}
        </div>
      ) : !data?.length ? (
        <Card>
          <EmptyState title={t.ui.nothingFound} text={t.announcements.notFoundText} />
        </Card>
      ) : (
        <>
          {featured && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => show(featured.id)}
              className="group grid w-full overflow-hidden rounded-[22px] border border-[#f3caca] bg-surface text-left shadow-card transition-shadow hover:shadow-lift md:grid-cols-[1.4fr_1fr]"
            >
              <div className="flex flex-col justify-between gap-6 p-6 md:p-8">
                <div>
                  <Meta a={featured} />
                  <h2 className="mt-3 text-[clamp(22px,2.4vw,30px)] leading-tight font-semibold tracking-[-0.03em] group-hover:text-deep">{featured.title}</h2>
                  <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{featured.excerpt}</p>
                </div>
                <Author a={featured} />
              </div>
              <AnnouncementCover a={featured} className="hidden min-h-[220px] md:block" />
            </motion.button>
          )}
          <motion.div layout className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence>
              {rest.map((a, i) => (
                <motion.button
                  key={a.id}
                  layout
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  onClick={() => show(a.id)}
                  className="group flex flex-col overflow-hidden rounded-[18px] border border-line/80 bg-surface text-left shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift"
                >
                  {a.imageUrl && <AnnouncementCover a={a} className="h-36" />}
                  <div className="flex flex-1 flex-col p-5">
                    <Meta a={a} />
                    <h3 className="mt-3 text-[16.5px] leading-snug font-semibold tracking-[-0.015em] group-hover:text-deep">{a.title}</h3>
                    <p className={cn('mt-2 text-[13.5px] leading-relaxed text-muted', a.imageUrl ? 'line-clamp-2' : 'line-clamp-4')}>{a.excerpt}</p>
                    <div className="mt-auto pt-5">
                      <Author a={a} />
                    </div>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
          </motion.div>
        </>
      )}

      <Modal open={!!open} onClose={() => show(null)} size="lg">
        {open && (
          <article>
            <AnnouncementCover a={open} className="-mx-6 -mt-5 mb-6 h-44" />
            <Meta a={open} />
            <h2 className="mt-3 text-[26px] leading-tight font-semibold tracking-[-0.03em]">{open.title}</h2>
            <p className="mt-1 text-[13px] text-muted">{formatDate(open.publishedAt, locale, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <p className="mt-5 text-[15px] leading-[1.7] text-ink">{open.body}</p>
            <div className="mt-6 border-t border-line-soft pt-4">
              <Author a={open} />
            </div>
          </article>
        )}
      </Modal>

      {canCreate && (
        <CreateAnnouncement
          open={creating}
          onClose={() => setCreating(false)}
          onCreated={() => reload()}
        />
      )}
    </div>
  )
}
