import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarPlus, CheckCircle2, ChevronLeft, ChevronRight, Info, Trash2, Users } from 'lucide-react'
import type { ActivityKind, Booking, Group, GroupBusy, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { spacesService, validateBooking, MAX_GROUPS, jointGuest } from '@/services/spaces.service'
import { tutorService, assignedTo } from '@/services/tutor.service'
import { adminService } from '@/services/admin.service'
import { ApiError } from '@/services/api/client'
import { useAuth } from '@/features/auth/AuthProvider'
import { DayBar, GroupBar, GuestBadge, SpacePhoto } from '@/features/spaces/SpaceParts'
import { bookingTimes, toHHMM } from '@/features/spaces/bookingTime'
import { findConflicts } from '@/utils/conflicts'
import { ACTIVITY_KINDS, useBusyLabel } from '@/features/activities/activityLook'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { EmptyState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { addDays, cn, fmt, formatDate, minutesOf, nowMinutes, startOfWeek, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'

type Zone = 'all' | 'dorm' | 'outdoor'

const defaultActivity = (s: Space): ActivityKind =>
  s.kind === 'field' ? 'football' : s.kind === 'mangal' ? 'bbq' : s.kind === 'room' ? 'cinema' : 'free'

interface Draft {
  date: string
  start: string
  end: string
  groupIds: string[]
  activity: ActivityKind
  note: string
}

export default function SpacesPage() {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const toast = useToast()
  const now = useNow()
  const bookingRole = user?.role === 'tutor' || user?.role === 'admin'

  const [zone, setZone] = useState<Zone>('all')
  const [weekStart, setWeekStart] = useState(() => startOfWeek(clockNow()))
  const [day, setDay] = useState(() => toISODate(clockNow()))
  const [open, setOpen] = useState<Space | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  /** bumped after every create or cancel so the lists below refetch */
  const [rev, setRev] = useState(0)

  const days = Array.from({ length: 7 }, (_, i) => toISODate(addDays(weekStart, i)))
  const spaces = useAsync(() => spacesService.getSpaces(), [])
  const bookings = useAsync(() => spacesService.getBookings({ from: days[0], to: days[6] }), [days[0], rev])
  const today = toISODate(now)
  const horizon = toISODate(addDays(now, 13))
  const upcoming = useAsync(() => spacesService.getBookings({ from: today, to: horizon }), [today, rev])
  const mine = (upcoming.data ?? []).filter((b) => b.bookedById === user?.id)
  const mineGroups = [...new Set(mine.flatMap((b) => b.groupIds))].sort().join(',')
  const mineBusy = useAsync<GroupBusy[]>(
    () => (mineGroups ? spacesService.getGroupBusy({ groupIds: mineGroups.split(','), from: today, to: horizon }) : Promise.resolve([])),
    [mineGroups, today, rev],
  )
  const draftGroups = draft?.groupIds.join(',') ?? ''
  const draftBusy = useAsync<GroupBusy[]>(
    () =>
      draft && draftGroups
        ? spacesService.getGroupBusy({ groupIds: draftGroups.split(','), from: draft.date, to: draft.date })
        : Promise.resolve([]),
    [draft?.date, draftGroups, rev],
  )
  const clashes = draft ? findConflicts({ ...draft, gender: open?.gender }, draftBusy.data ?? []) : { blocking: [], warnings: [] }
  const busyText = useBusyLabel()
  // the form's day may be outside the week shown, so it loads its own bookings
  const draftDay = useAsync<Booking[]>(
    () => (draft ? spacesService.getBookings({ from: draft.date, to: draft.date }) : Promise.resolve([])),
    [draft?.date, rev],
  )
  const groups = useAsync<Group[]>(
    () =>
      user?.role === 'admin' ? adminService.getGroups() : user?.role === 'tutor' ? tutorService.bookingGroups() : Promise.resolve([]),
    [user?.role],
  )

  const own = (id: string) => user?.role === 'admin' || assignedTo(groups.data?.find(g => g.id === id), user)
  const canBook = bookingRole && !!groups.data?.some(g => own(g.id))
  const list = (spaces.data ?? []).filter((s) => zone === 'all' || s.zone === zone)
  const byKey = useMemo(() => {
    const m = new Map<string, Booking[]>()
    for (const b of bookings.data ?? []) {
      const k = `${b.spaceId}|${b.date}`
      m.set(k, [...(m.get(k) ?? []), b])
    }
    return m
  }, [bookings.data])
  const on = (spaceId: string, date: string) => byKey.get(`${spaceId}|${date}`) ?? []
  const spaceName = (id: string) => spaces.data?.find((s) => s.id === id)?.name ?? id

  const moveWeek = (n: number) => {
    const ws = addDays(weekStart, n * 7)
    setWeekStart(ws)
    setDay(toISODate(ws))
  }

  const openSpace = (s: Space) => {
    setOpen(s)
    setDraft(null)
    setError(null)
  }
  const startDraft = (s: Space, date: string, startMin?: number) => {
    const first = Math.max(startMin ?? 21 * 60, date === today ? Math.ceil((nowMinutes(now) + 1) / 15) * 15 : 0)
    const start = Math.min(first, 22 * 60)
    setDraft({
      date,
      start: toHHMM(start),
      end: toHHMM(Math.min(start + 60, minutesOf('22:30'))),
      groupIds: groups.data?.length === 1 ? [groups.data[0].id] : [],
      activity: defaultActivity(s),
      note: '',
    })
    setError(null)
  }

  const submit = async () => {
    if (!open || !draft) return
    const problem = validateBooking(draft, clockNow())
    if (problem) return setError(problem)
    const [taken] = clashes.blocking
    if (taken) return setError(fmt(t.spaces.groupTaken, { group: taken.groupName, from: taken.start, to: taken.end }))
    setSaving(true)
    try {
      const b = await spacesService.createBooking({ ...draft, spaceId: open.id, note: draft.note.trim() || undefined })
      toast({
        kind: 'success',
        title: b.guest ? t.spaces.invitedTitle : t.spaces.booked,
        text: fmt(t.spaces.bookedText, {
          space: open.name,
          date: formatDate(b.date, locale, { weekday: 'short', day: 'numeric', month: 'short' }),
          from: b.start,
          to: b.end,
        }).concat(b.guest ? ` · ${fmt(t.spaces.invitedText, { group: b.guest.groupName, tutor: b.guest.tutor })}` : ''),
      })
      setDraft(null)
      setRev((r) => r + 1)
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  const cancel = async (b: Booking) => {
    try {
      await spacesService.cancelBooking(b.id)
      toast({ kind: 'info', title: t.spaces.cancelled, text: `${spaceName(b.spaceId)} · ${b.start}–${b.end}` })
      setRev((r) => r + 1)
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) })
    }
  }

  // the second group of a joint event gets an invitation when its tutor is someone else
  const guestGroup = draft ? jointGuest(draft.groupIds, user?.id, groups.data ?? [], open?.gender) : undefined
  const inviteHint = guestGroup ? fmt(t.spaces.inviteHint, { group: guestGroup.name, tutor: guestGroup.tutor ?? '' }) : undefined

  const placeLabel = (s: Space) =>
    s.zone === 'outdoor' ? t.spaces.shared : s.gender === 'female' ? t.spaces.dormFemale : t.spaces.dormMale

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="max-w-xl text-[14px] text-muted">{t.spaces.intro}</p>
        <Tabs<Zone>
          value={zone}
          onChange={setZone}
          items={[
            { value: 'all', label: t.spaces.all },
            { value: 'dorm', label: t.spaces.dorm },
            { value: 'outdoor', label: t.spaces.outdoor },
          ]}
        />
      </div>

      {/* week and day */}
      <Card className="p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[14px] font-semibold">
            {formatDate(days[0], locale, { day: 'numeric', month: 'short' })} –{' '}
            {formatDate(days[6], locale, { day: 'numeric', month: 'short' })}
          </p>
          <div className="flex gap-1">
            <IconButton label={t.ui.prev} onClick={() => moveWeek(-1)}>
              <ChevronLeft className="size-4" />
            </IconButton>
            <IconButton label={t.ui.forward} onClick={() => moveWeek(1)}>
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {days.map((d) => {
            const count = (bookings.data ?? []).filter(
              (b) => b.date === d && (zone === 'all' || list.some((s) => s.id === b.spaceId)),
            ).length
            return (
              <button
                key={d}
                onClick={() => setDay(d)}
                className={cn(
                  'flex flex-col items-center rounded-[12px] py-2 transition-colors',
                  d === day ? 'bg-accent text-white shadow-glow' : 'hover:bg-ice',
                  d < today && d !== day && 'opacity-55',
                )}
              >
                <span className={cn('text-[11.5px] capitalize', d === day ? 'text-white/80' : 'text-muted')}>
                  {formatDate(d, locale, { weekday: 'short' })}
                </span>
                <span className="tabular text-[17px] font-semibold">{Number(d.slice(8))}</span>
                <span className={cn('mt-0.5 size-1.5 rounded-full', count ? (d === day ? 'bg-white' : 'bg-primary') : 'bg-transparent')} />
              </button>
            )
          })}
        </div>
      </Card>

      {user?.role === 'admin' && (
        <p className="flex items-start gap-2 text-[13px] text-muted">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" /> {t.spaces.adminNote}
        </p>
      )}

      {/* catalogue */}
      {spaces.loading ? (
        <Card className="p-5">
          <SkeletonRows rows={4} />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState title={t.spaces.empty} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => {
            const items = on(s.id, day)
            const m = nowMinutes(now)
            const current = day === today ? items.find((b) => m >= minutesOf(b.start) && m < minutesOf(b.end)) : undefined
            return (
              <button
                key={s.id}
                onClick={() => openSpace(s)}
                className="group overflow-hidden rounded-[20px] border border-line-soft bg-surface text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#cddcf2]"
              >
                <SpacePhoto space={s} className="h-32 w-full" />
                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[16px] font-semibold tracking-[-0.01em]">{s.name}</p>
                      <p className="text-[12.5px] text-muted">
                        {placeLabel(s)} · {fmt(t.spaces.people, { n: s.capacity })}
                      </p>
                    </div>
                    {current ? (
                      <Badge tone="warning">{fmt(t.spaces.busyNow, { time: current.end })}</Badge>
                    ) : items.length ? (
                      <Badge tone="primary">{fmt(t.spaces.bookedCount, { n: items.length })}</Badge>
                    ) : (
                      <Badge tone="success">{t.spaces.freeAllDay}</Badge>
                    )}
                  </div>
                  <DayBar bookings={items} nowMinute={day === today ? m : undefined} labels />
                  {s.placeholderName && <p className="text-[11.5px] text-faint">{t.spaces.placeholderName}</p>}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* my bookings */}
      {canBook && (
        <Card className="p-5">
          <p className="mb-3 text-[15px] font-semibold tracking-[-0.01em]">{t.spaces.mine}</p>
          {mine.length === 0 ? (
            <p className="text-[13.5px] text-muted">{t.spaces.noMine}</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {mine.map((b) => {
                const warn = findConflicts(b, mineBusy.data ?? [], b.id).warnings
                return (
                  <li key={b.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {spaceName(b.spaceId)} · {t.spaces.activities[b.activity]}
                      </p>
                      <p className="text-[12.5px] text-muted">
                        {formatDate(b.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}, {b.start}–{b.end} ·{' '}
                        {b.groupNames.join(', ')}
                      </p>
                      {b.guest && (
                        <div className="mt-1">
                          <GuestBadge guest={b.guest} />
                        </div>
                      )}
                      {warn.map((w, i) => (
                        <p key={i} className="mt-1 flex items-start gap-1.5 text-[12.5px] font-medium text-warning">
                          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {busyText(w)}
                        </p>
                      ))}
                    </div>
                    {b.date >= today && (
                      <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => cancel(b)}>
                        <span className="hidden sm:inline">{t.spaces.cancel}</span>
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}

      {/* space: week calendar, then the booking form */}
      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        size="lg"
        title={open?.name}
        description={open ? `${placeLabel(open)} · ${fmt(t.spaces.people, { n: open.capacity })}` : undefined}
        footer={
          open &&
          (draft ? (
            <div className="flex w-full justify-between gap-2">
              <Button variant="ghost" onClick={() => setDraft(null)}>
                {t.spaces.back}
              </Button>
              <Button loading={saving} disabled={!draft.groupIds.some(own) || clashes.blocking.length > 0} onClick={submit} icon={<CalendarPlus className="size-4" />}>
                {clashes.warnings.length ? t.spaces.bookAnyway : t.spaces.book}
              </Button>
            </div>
          ) : canBook ? (
            <Button
              className="w-full sm:w-auto"
              icon={<CalendarPlus className="size-4" />}
              onClick={() => startDraft(open, day >= today ? day : today)}
            >
              {t.spaces.book}
            </Button>
          ) : (
            <p className="text-[13px] text-muted">{t.spaces.readOnly}</p>
          ))
        }
      >
        {open && !draft && (
          <div className="space-y-4">
            <SpacePhoto space={open} className="h-36 w-full rounded-[14px]" />
            <div>
              <p className="text-[14px] font-semibold">{t.spaces.week}</p>
              {canBook && <p className="text-[12.5px] text-muted">{t.spaces.tapToBook}</p>}
            </div>
            <div className="space-y-2">
              {days.map((d) => (
                <div key={d} className="flex items-center gap-3">
                  <span className={cn('w-14 shrink-0 text-[12.5px] capitalize', d === today ? 'font-semibold text-primary' : 'text-muted')}>
                    {formatDate(d, locale, { weekday: 'short', day: 'numeric' })}
                  </span>
                  <DayBar
                    className="flex-1"
                    bookings={on(open.id, d)}
                    nowMinute={d === today ? nowMinutes(now) : undefined}
                    onPick={canBook && d >= today ? (m) => startDraft(open, d, m) : undefined}
                  />
                </div>
              ))}
              <div className="flex gap-3">
                <span className="w-14 shrink-0" />
                <DayBar className="flex-1 [&>div:first-child]:hidden" bookings={[]} labels />
              </div>
            </div>
            <BookingList
              items={days.flatMap((d) => on(open.id, d))}
              canCancel={(b) => b.date >= today && (user?.role === 'admin' || b.bookedById === user?.id)}
              onCancel={cancel}
            />
          </div>
        )}

        {open && draft && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field label={t.ui.date} htmlFor="bk-date">
                <Input
                  id="bk-date"
                  type="date"
                  value={draft.date}
                  min={today}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </Field>
              <Field label={t.spaces.from} htmlFor="bk-from">
                <Select id="bk-from" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })}>
                  {bookingTimes.slice(0, -1).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
              <Field label={t.spaces.to} htmlFor="bk-to">
                <Select id="bk-to" value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })}>
                  {bookingTimes.slice(1).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </Field>
            </div>

            <DayBar bookings={(draftDay.data ?? []).filter((b) => b.spaceId === open.id)} preview={draft} labels />

            <Field label={t.spaces.groups} hint={inviteHint ?? t.spaces.groupsHint}>
              <div className="flex flex-wrap gap-2">
                {(groups.data ?? []).map((g) => {
                  const picked = draft.groupIds.includes(g.id)
                  const full = !picked && (draft.groupIds.length >= MAX_GROUPS || (!draft.groupIds.some(own) && !own(g.id)))
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={full}
                      aria-pressed={picked}
                      onClick={() =>
                        setDraft({ ...draft, groupIds: picked ? draft.groupIds.filter((x) => x !== g.id) : [...draft.groupIds, g.id] })
                      }
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-medium transition-colors',
                        picked ? 'border-primary bg-primary text-white' : 'border-line bg-surface hover:border-[#c9d6ea]',
                        full && 'cursor-not-allowed opacity-40',
                      )}
                    >
                      <Users className="size-3.5" /> {g.name}
                    </button>
                  )
                })}
              </div>
            </Field>

            {draft.groupIds.length > 0 && (
              <div className="space-y-2.5 rounded-[14px] border border-line-soft p-3.5">
                <p className="text-[13px] font-semibold">{t.spaces.groupDay}</p>
                {draft.groupIds.map((gid) => {
                  const items = (draftBusy.data ?? []).filter((b) => b.groupId === gid)
                  const name = groups.data?.find((g) => g.id === gid)?.name ?? gid
                  const hit = [...clashes.blocking, ...clashes.warnings].some((b) => b.groupId === gid)
                  return (
                    <div key={gid} className="flex items-center gap-3">
                      <span className="w-12 shrink-0 text-[12.5px] font-medium">{name}</span>
                      <div className="flex-1">
                        <GroupBar items={items} preview={draft} clash={hit} />
                      </div>
                    </div>
                  )
                })}
                <div className="flex gap-3">
                  <span className="w-12 shrink-0" />
                  <DayBar className="flex-1 [&>div:first-child]:hidden" bookings={[]} labels />
                </div>
                {draftBusy.loading ? null : clashes.blocking.length + clashes.warnings.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-[13px] font-medium text-success">
                    <CheckCircle2 className="size-4" /> {t.spaces.noClash}
                  </p>
                ) : (
                  <div
                    className={cn(
                      'space-y-1 rounded-[10px] px-3 py-2',
                      clashes.blocking.length ? 'bg-error-soft text-error' : 'bg-warning-soft text-warning',
                    )}
                  >
                    <p className="text-[13px] font-semibold">{t.spaces.clashes}</p>
                    {[...clashes.blocking, ...clashes.warnings].map((b, i) => (
                      <p key={i} className="flex items-start gap-1.5 text-[12.5px]">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {busyText(b)}
                      </p>
                    ))}
                    {clashes.blocking.length === 0 && <p className="text-[12px] opacity-80">{t.spaces.clashHint}</p>}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t.spaces.activity} htmlFor="bk-act">
                <Select
                  id="bk-act"
                  value={draft.activity}
                  onChange={(e) => setDraft({ ...draft, activity: e.target.value as ActivityKind })}
                >
                  {ACTIVITY_KINDS.map((a) => (
                    <option key={a} value={a}>
                      {t.spaces.activities[a]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t.spaces.note} htmlFor="bk-note">
                <Input
                  id="bk-note"
                  value={draft.note}
                  maxLength={140}
                  placeholder={t.spaces.notePlaceholder}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                />
              </Field>
            </div>

            {error && <p className="rounded-[10px] bg-error-soft px-3 py-2 text-[13px] font-medium text-error">{error}</p>}
          </div>
        )}
      </Modal>
    </div>
  )
}

function BookingList({
  items,
  canCancel,
  onCancel,
}: {
  items: Booking[]
  canCancel: (b: Booking) => boolean
  onCancel: (b: Booking) => void
}) {
  const { t, locale } = useI18n()
  if (!items.length) return <p className="text-[13px] text-muted">{t.spaces.noBookings}</p>
  return (
    <ul className="divide-y divide-line-soft rounded-[14px] border border-line-soft">
      {items.map((b) => (
        <li key={b.id} className="flex items-center gap-3 px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium">
              <span className="capitalize">{formatDate(b.date, locale, { weekday: 'short', day: 'numeric' })}</span>, {b.start}–{b.end} ·{' '}
              {t.spaces.activities[b.activity]}
            </p>
            <p className="truncate text-[12px] text-muted">
              {b.guest?.status === 'pending' ? `${fmt(t.spaces.guestPending, { group: b.guest.groupName })} · ` : ''}
              {b.groupNames.join(', ')} · {fmt(t.spaces.by, { name: b.bookedBy })}
              {b.note ? ` · ${b.note}` : ''}
            </p>
          </div>
          {canCancel(b) && (
            <IconButton label={t.spaces.cancel} onClick={() => onCancel(b)}>
              <Trash2 className="size-4" />
            </IconButton>
          )}
        </li>
      ))}
    </ul>
  )
}
