import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertTriangle, ChevronLeft, ChevronRight, MapPin, Plus, Trash2 } from 'lucide-react'
import type { ActivityKind, ActivityPlace, Booking, Group, GroupBusy, PlannedActivity, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { activitiesService, EVENING_START } from '@/services/activities.service'
import { spacesService, validateBooking } from '@/services/spaces.service'
import { tutorService } from '@/services/tutor.service'
import { adminService } from '@/services/admin.service'
import { useAuth } from '@/features/auth/AuthProvider'
import { bookingTimes } from '@/features/spaces/bookingTime'
import { ACTIVITY_KINDS, activityLook as look, useBusyLabel } from '@/features/activities/activityLook'
import { Card } from '@/components/ui/Card'
import { Button, IconButton } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { addDays, cn, fmt, formatDate, startOfWeek, toISODate } from '@/utils'
import { findConflicts, overlaps, sameAudience } from '@/utils/conflicts'
import { clockNow } from '@/utils/clock'

/** a sensible space for the activity, if the tutor can book it */
const spaceFor = (a: ActivityKind, list: Space[]) =>
  (a === 'football' && list.find((s) => s.kind === 'field')) || (a === 'bbq' && list.find((s) => s.kind === 'mangal')) || list[0]

interface Draft {
  date: string
  start: string
  end: string
  activity: ActivityKind
  place: ActivityPlace
  spaceId: string
  note: string
}

export default function ActivitiesPage() {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const toast = useToast()
  const now = useNow()
  const canPlan = user?.role === 'tutor' || user?.role === 'admin'
  const today = toISODate(now)

  const [weekStart, setWeekStart] = useState(() => startOfWeek(clockNow()))
  const [params] = useSearchParams()
  const [picked, setPicked] = useState<string | null>(() => params.get('group'))
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [rev, setRev] = useState(0)

  const days = Array.from({ length: 7 }, (_, i) => toISODate(addDays(weekStart, i)))
  const groups = useAsync<Group[]>(
    () =>
      user?.role === 'admin'
        ? adminService.getGroups()
        : user?.role === 'tutor'
          ? tutorService.getTutorGroups()
          : Promise.resolve(user?.groupId ? [{ id: user.groupId, name: user.groupName ?? user.groupId } as Group] : []),
    [user?.role, user?.groupId],
  )
  // ?group= from a link counts only for one of the user's own groups
  const groupId = (picked && groups.data?.find((g) => g.id === picked)?.id) || groups.data?.[0]?.id || null
  const groupName = groups.data?.find((g) => g.id === groupId)?.name ?? ''

  const plan = useAsync(
    () => (groupId ? activitiesService.getPlan({ groupId, from: days[0], to: days[6] }) : Promise.resolve([])),
    [groupId, days[0], rev],
  )
  const busy = useAsync<GroupBusy[]>(
    () => (groupId ? spacesService.getGroupBusy({ groupIds: [groupId], from: days[0], to: days[6] }) : Promise.resolve([])),
    [groupId, days[0], rev],
  )
  const spaces = useAsync<Space[]>(() => spacesService.getSpaces(), [])
  const dayBookings = useAsync<Booking[]>(
    () => (draft ? spacesService.getBookings({ from: draft.date, to: draft.date }) : Promise.resolve([])),
    [draft?.date, rev],
  )

  const items = plan.data ?? []
  const on = (d: string) => items.filter((p) => p.date === d)
  const plannedDays = days.filter((d) => on(d).length).length
  const spaceName = (id?: string) => spaces.data?.find((s) => s.id === id)?.name
  const warningsOf = (p: Pick<PlannedActivity, 'date' | 'start' | 'end'>) =>
    groupId ? findConflicts({ ...p, groupIds: [groupId] }, busy.data ?? []).warnings : []
  const label = useBusyLabel()
  const busyText = (b: GroupBusy) =>
    label(b, false) ? `${t.spaces.busyKinds.etude}, ${b.start}–${b.end}` : `${t.spaces.busyKinds[b.kind]}: ${b.title}, ${b.start}–${b.end}`

  const moveWeek = (n: number) => setWeekStart(addDays(weekStart, n * 7))

  const openDraft = (date: string) => {
    const list = spaces.data ?? []
    setDraft({
      date,
      start: EVENING_START,
      end: '22:00',
      activity: 'cinema',
      place: 'classroom',
      spaceId: spaceFor('cinema', list)?.id ?? '',
      note: '',
    })
    setError(null)
  }

  // what blocks or warns about the draft, before it is sent
  const draftWarnings = draft ? warningsOf(draft) : []
  const draftGender = draft?.place === 'space' ? spaces.data?.find((s) => s.id === draft.spaceId)?.gender : undefined
  const draftTaken = draft ? on(draft.date).find((p) => overlaps(p, draft) && sameAudience(p.gender, draftGender)) : undefined
  const spaceTaken =
    draft?.place === 'space'
      ? (dayBookings.data ?? []).find((b) => b.spaceId === draft.spaceId && b.date === draft.date && overlaps(b, draft))
      : undefined

  const submit = async () => {
    if (!draft || !groupId) return
    const problem = validateBooking({ ...draft, groupIds: [groupId] }, clockNow())
    if (problem) return setError(problem)
    setSaving(true)
    try {
      await activitiesService.planActivity({
        groupId,
        date: draft.date,
        start: draft.start,
        end: draft.end,
        activity: draft.activity,
        place: draft.place,
        spaceId: draft.place === 'space' ? draft.spaceId : undefined,
        note: draft.note.trim() || undefined,
      })
      toast({
        kind: 'success',
        title: draft.place === 'space' ? t.plan.savedSpace : t.plan.saved,
        text: `${groupName} · ${formatDate(draft.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}, ${draft.start}–${draft.end}`,
      })
      setDraft(null)
      setRev((r) => r + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (p: PlannedActivity) => {
    try {
      await activitiesService.removeActivity(p.id)
      toast({ kind: 'info', title: t.plan.removed, text: `${t.spaces.activities[p.activity]} · ${p.start}–${p.end}` })
      setRev((r) => r + 1)
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) })
    }
  }

  if (!groups.loading && !groupId) {
    return (
      <Card>
        <EmptyState title={t.plan.noGroups} />
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="max-w-2xl text-[14px] text-muted">{canPlan ? t.plan.intro : t.plan.introStudent}</p>
        {canPlan && (groups.data?.length ?? 0) > 1 && groupId && (
          <Tabs<string> value={groupId} onChange={setPicked} items={(groups.data ?? []).map((g) => ({ value: g.id, label: g.name }))} />
        )}
      </div>

      <Card className="flex items-center justify-between gap-3 p-3 sm:p-4">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">
            {groupName} · {formatDate(days[0], locale, { day: 'numeric', month: 'short' })} –{' '}
            {formatDate(days[6], locale, { day: 'numeric', month: 'short' })}
          </p>
          <p className="text-[12.5px] text-muted">{fmt(t.plan.planned, { n: plannedDays })}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <IconButton label={t.ui.prev} onClick={() => moveWeek(-1)}>
            <ChevronLeft className="size-4" />
          </IconButton>
          <IconButton label={t.ui.forward} onClick={() => moveWeek(1)}>
            <ChevronRight className="size-4" />
          </IconButton>
        </div>
      </Card>

      {plan.loading && !plan.data ? (
        <Card className="p-5">
          <SkeletonRows rows={5} />
        </Card>
      ) : (
        <ul className="space-y-3">
          {days.map((d) => {
            const list = on(d)
            const past = d < today
            return (
              <li
                key={d}
                className={cn(
                  'flex gap-3 rounded-[18px] border bg-surface p-3.5 shadow-card sm:gap-4 sm:p-4',
                  d === today ? 'border-[#bcd1f5]' : 'border-line-soft',
                  past && 'opacity-60',
                )}
              >
                <div className="w-12 shrink-0 text-center sm:w-14">
                  <p className={cn('text-[12px] capitalize', d === today ? 'font-semibold text-primary' : 'text-muted')}>
                    {formatDate(d, locale, { weekday: 'short' })}
                  </p>
                  <p className="tabular text-[22px] leading-tight font-semibold">{Number(d.slice(8))}</p>
                  {d === today && <p className="text-[10.5px] font-semibold text-primary">{t.plan.today}</p>}
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  {list.length === 0 && <p className="pt-2 text-[13.5px] text-faint">{t.plan.free}</p>}
                  {list.map((p) => {
                    const L = look[p.activity]
                    const warn = warningsOf(p)
                    const mine = user?.role === 'admin' || p.plannedById === user?.id
                    return (
                      <div key={p.id} className="flex items-start gap-3">
                        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-[12px]', L.tone)}>
                          <L.icon className="size-5" strokeWidth={1.8} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">
                            <span className="tabular">
                              {p.start}–{p.end}
                            </span>{' '}
                            · {t.spaces.activities[p.activity]}
                          </p>
                          <p className="flex items-center gap-1 text-[12.5px] text-muted">
                            <MapPin className="size-3.5 shrink-0" />
                            <span className="truncate">
                              {p.place === 'classroom' ? t.plan.classroom : (spaceName(p.spaceId) ?? t.plan.hiddenSpace)}
                            </span>
                          </p>
                          {p.pending && (
                            <p className="mt-0.5 inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-[11.5px] font-semibold text-warning">
                              {t.plan.pending}
                            </p>
                          )}
                          {!!p.sharedWith?.length && (
                            <p className="text-[12.5px] text-muted">{fmt(t.plan.together, { groups: p.sharedWith.join(', ') })}</p>
                          )}
                          {p.note && <p className="mt-0.5 text-[12.5px] text-ink/80">{p.note}</p>}
                          {p.plannedBy && <p className="text-[11.5px] text-faint">{fmt(t.plan.by, { name: p.plannedBy })}</p>}
                          {warn.map((w, i) => (
                            <p key={i} className="mt-1 flex items-start gap-1.5 text-[12.5px] font-medium text-warning">
                              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {busyText(w)}
                            </p>
                          ))}
                        </div>
                        {canPlan && mine && !past && !p.sharedWith?.length && (
                          <IconButton label={t.plan.remove} onClick={() => remove(p)}>
                            <Trash2 className="size-4" />
                          </IconButton>
                        )}
                      </div>
                    )
                  })}
                </div>

                {canPlan && !past && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0 self-start"
                    icon={<Plus className="size-4" />}
                    onClick={() => openDraft(d)}
                  >
                    <span className="hidden sm:inline">{t.plan.add}</span>
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title={fmt(t.plan.newTitle, { group: groupName })}
        description={draft ? formatDate(draft.date, locale, { weekday: 'long', day: 'numeric', month: 'long' }) : undefined}
        footer={
          <Button
            className="w-full sm:w-auto"
            loading={saving}
            disabled={!!draftTaken || !!spaceTaken || (draft?.place === 'space' && !draft.spaceId)}
            onClick={submit}
            icon={<Plus className="size-4" />}
          >
            {draftWarnings.length ? t.spaces.bookAnyway : t.plan.save}
          </Button>
        }
      >
        {draft && (
          <div className="space-y-4">
            <Field label={t.spaces.activity} htmlFor="pa-act">
              <Select
                id="pa-act"
                value={draft.activity}
                onChange={(e) => {
                  const activity = e.target.value as ActivityKind
                  setDraft({ ...draft, activity, spaceId: spaceFor(activity, spaces.data ?? [])?.id ?? draft.spaceId })
                }}
              >
                {ACTIVITY_KINDS.map((a) => (
                  <option key={a} value={a}>
                    {t.spaces.activities[a]}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t.spaces.from} htmlFor="pa-from">
                <Select id="pa-from" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })}>
                  {bookingTimes.slice(0, -1).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t.spaces.to} htmlFor="pa-to">
                <Select id="pa-to" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })}>
                  {bookingTimes.slice(1).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label={t.plan.place}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(['classroom', 'space'] as const).map((pl) => (
                  <button
                    key={pl}
                    type="button"
                    aria-pressed={draft.place === pl}
                    onClick={() =>
                      setDraft({ ...draft, place: pl, spaceId: draft.spaceId || (spaceFor(draft.activity, spaces.data ?? [])?.id ?? '') })
                    }
                    className={cn(
                      'h-11 rounded-[12px] border px-3 text-[13.5px] font-medium transition-colors',
                      draft.place === pl ? 'border-primary bg-primary/8 text-primary' : 'border-line hover:border-[#c9d6ea]',
                    )}
                  >
                    {pl === 'classroom' ? t.plan.classroom : t.plan.inSpace}
                  </button>
                ))}
              </div>
            </Field>

            {draft.place === 'space' && (
              <Field label={t.plan.space} htmlFor="pa-space" error={spaceTaken ? t.plan.spaceTaken : undefined}>
                <Select id="pa-space" value={draft.spaceId} onChange={(e) => setDraft({ ...draft, spaceId: e.target.value })}>
                  {(spaces.data ?? []).map((s) => {
                    const clash = (dayBookings.data ?? []).find((b) => b.spaceId === s.id && overlaps(b, draft))
                    return (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {clash ? ` — ${fmt(t.plan.taken, { from: clash.start, to: clash.end })}` : ''}
                      </option>
                    )
                  })}
                </Select>
              </Field>
            )}

            <Field label={t.spaces.note} htmlFor="pa-note">
              <Input
                id="pa-note"
                value={draft.note}
                maxLength={140}
                placeholder={t.spaces.notePlaceholder}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </Field>

            {draftTaken && (
              <p className="rounded-[10px] bg-error-soft px-3 py-2 text-[13px] font-medium text-error">
                {fmt(t.spaces.groupTaken, { group: groupName, from: draftTaken.start, to: draftTaken.end })}
              </p>
            )}
            {!draftTaken && draftWarnings.length > 0 && (
              <div className="space-y-1 rounded-[10px] bg-warning-soft px-3 py-2 text-warning">
                <p className="text-[13px] font-semibold">{t.spaces.clashes}</p>
                {draftWarnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-1.5 text-[12.5px]">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {busyText(w)}
                  </p>
                ))}
                <p className="text-[12px] opacity-80">{t.spaces.clashHint}</p>
              </div>
            )}
            {error && <p className="rounded-[10px] bg-error-soft px-3 py-2 text-[13px] font-medium text-error">{error}</p>}
          </div>
        )}
      </Modal>
    </div>
  )
}
