import { RollCall } from '@/features/tutor/RollCall'
import { USE_MOCKS } from '@/services/config'
import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarRange, CalendarX2, DoorOpen, MapPin, Moon, Plus, Sparkles } from 'lucide-react'
import type { Booking, Group, GroupBusy, PlannedActivity, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { activitiesService } from '@/services/activities.service'
import { spacesService } from '@/services/spaces.service'
import { tutorService } from '@/services/tutor.service'
import { activityLook } from '@/features/activities/activityLook'
import { GuestBadge } from '@/features/spaces/SpaceParts'
import { InvitationsCard } from '@/features/spaces/InvitationsCard'
import { Card, CardHeader } from '@/components/ui/Card'
import { SkeletonRows } from '@/components/ui/Feedback'
import { useI18n } from '@/locales'
import { useAuth } from '@/features/auth/AuthProvider'
import { addDays, cn, fmt, formatDate, minutesOf, nowMinutes, startOfWeek, toISODate } from '@/utils'
import { findConflicts } from '@/utils/conflicts'

/** days ahead checked for evenings nobody planned */
const LOOKAHEAD = 3

interface Desk {
  groups: Group[]
  plan: PlannedActivity[]
  busy: GroupBusy[]
  bookings: Booking[]
  spaces: Space[]
}

/** Everything the tutor desk needs, in one load: the groups, their plan and timetable for two weeks */
async function loadDesk(from: string, to: string, today: string, horizon: string): Promise<Desk> {
  const groups = await tutorService.getTutorGroups()
  const ids = groups.map((g) => g.id)
  const [plans, busy, bookings, spaces] = await Promise.all([
    Promise.all(ids.map((groupId) => activitiesService.getPlan({ groupId, from, to }))),
    ids.length ? spacesService.getGroupBusy({ groupIds: ids, from, to }) : Promise.resolve([]),
    spacesService.getBookings({ from: today, to: horizon }),
    spacesService.getSpaces(),
  ])
  return { groups, plan: plans.flat(), busy, bookings, spaces }
}

export default function TutorPage() {
  const { t, locale } = useI18n()
  const { user } = useAuth()
  const now = useNow()
  const today = toISODate(now)
  const weekStart = startOfWeek(now)
  const from = toISODate(weekStart)
  const to = toISODate(addDays(weekStart, 13))
  const horizon = toISODate(addDays(now, 13))
  const week = Array.from({ length: 7 }, (_, i) => toISODate(addDays(weekStart, i)))

  const desk = useAsync(() => loadDesk(from, to, today, horizon), [from, today])
  const d = desk.data
  const spaceName = (id?: string) => d?.spaces.find((s) => s.id === id)?.name
  const placeOf = (p: PlannedActivity) => (p.place === 'classroom' ? t.plan.classroom : (spaceName(p.spaceId) ?? t.plan.hiddenSpace))
  const on = (groupId: string, date: string) => (d?.plan ?? []).filter((p) => p.groupId === groupId && p.date === date)
  const short = (iso: string) => formatDate(iso, locale, { weekday: 'short', day: 'numeric', month: 'short' })

  /** what the group is doing now, or next today */
  const status = (groupId: string) => {
    const m = nowMinutes(now)
    const todays = (d?.busy ?? []).filter((b) => b.groupId === groupId && b.date === today && b.kind !== 'booking')
    const current = todays.find((b) => minutesOf(b.start) <= m && m < minutesOf(b.end))
    if (current) return fmt(t.tutor.nowDoing, { what: t.spaces.busyKinds[current.kind], to: current.end })
    const next = todays.find((b) => minutesOf(b.start) > m)
    return next ? fmt(t.tutor.nextDoing, { what: t.spaces.busyKinds[next.kind], at: next.start }) : t.tutor.dayDone
  }

  // things to look at: plans that run into lessons or etudes, evenings nobody planned
  const clashes = (d?.plan ?? [])
    .filter((p) => p.date >= today)
    .flatMap((p) => findConflicts({ ...p, groupIds: [p.groupId] }, d?.busy ?? []).warnings.map((w) => ({ p, w })))
  const soon = Array.from({ length: LOOKAHEAD }, (_, i) => toISODate(addDays(now, i)))
  const gaps = soon
    .map((date) => ({ date, groups: (d?.groups ?? []).filter((g) => on(g.id, date).length === 0) }))
    .filter((x) => x.groups.length)
  const mine = (d?.bookings ?? []).filter((b) => b.bookedById === user?.id)

  if (desk.loading && !d) {
    return (
      <Card className="p-5">
        <SkeletonRows rows={6} />
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-[14px] text-muted">{t.tutor.intro}</p>

      {USE_MOCKS && user && d && <RollCall groups={d.groups} user={user} today={today} />}

      <InvitationsCard spaces={d?.spaces} onAnswered={desk.reload} />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* tonight */}
        <Card className="lg:col-span-7">
          <CardHeader
            title={t.tutor.tonight}
            subtitle={formatDate(today, locale, { weekday: 'long', day: 'numeric', month: 'long' })}
            icon={<Moon />}
            to="/app/activities"
            toLabel={t.tutor.openPlan}
          />
          <ul className="divide-y divide-line-soft px-5 pb-3">
            {(d?.groups ?? []).map((g) => {
              const items = on(g.id, today)
              return (
                <li key={g.id} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5 w-12 shrink-0 rounded-[8px] bg-ice py-1 text-center text-[12.5px] font-semibold text-deep">
                    {g.name}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {items.length === 0 ? (
                      <p className="text-[13.5px] text-faint">{t.tutor.notPlanned}</p>
                    ) : (
                      items.map((p) => {
                        const L = activityLook[p.activity]
                        return (
                          <div key={p.id} className="flex items-center gap-2.5">
                            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-[10px]', L.tone)}>
                              <L.icon className="size-4" strokeWidth={1.8} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-medium">
                                <span className="tabular">{p.start}</span> · {t.spaces.activities[p.activity]}
                              </p>
                              <p className="flex items-center gap-1 truncate text-[12px] text-muted">
                                <MapPin className="size-3 shrink-0" /> {placeOf(p)}
                              </p>
                            </div>
                          </div>
                        )
                      })
                    )}
                    <p className="text-[12px] text-faint">{status(g.id)}</p>
                  </div>
                  {items.length === 0 && (
                    <Link
                      to={`/app/activities?group=${g.id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-medium text-primary hover:bg-ice"
                    >
                      <Plus className="size-3.5" />
                      <span className="hidden sm:inline">{t.plan.add}</span>
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>

        {/* attention */}
        <Card className="lg:col-span-5">
          <CardHeader title={t.tutor.attention} icon={<AlertTriangle />} />
          <ul className="space-y-2 px-5 pb-5">
            {clashes.length === 0 && gaps.length === 0 && <li className="text-[13.5px] text-muted">{t.tutor.allClear}</li>}
            {clashes.map(({ p, w }, i) => (
              <li key={`c${i}`}>
                <Link
                  to={`/app/activities?group=${p.groupId}`}
                  className="flex items-start gap-2.5 rounded-[12px] bg-warning-soft px-3 py-2.5 text-warning hover:brightness-[0.98]"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span className="text-[13px]">
                    <b className="font-semibold">
                      {p.groupName} · {short(p.date)}
                    </b>
                    <br />
                    {fmt(t.tutor.clash, {
                      what: t.spaces.activities[p.activity],
                      time: `${p.start}–${p.end}`,
                      with: t.spaces.busyKinds[w.kind],
                      at: `${w.start}–${w.end}`,
                    })}
                  </span>
                </Link>
              </li>
            ))}
            {gaps.map((x) => (
              <li key={x.date}>
                <div className="flex items-start gap-2.5 rounded-[12px] bg-ice px-3 py-2.5">
                  <CalendarX2 className="mt-0.5 size-4 shrink-0 text-primary" />
                  <div className="min-w-0 text-[13px]">
                    <p className="font-semibold first-letter:uppercase">{x.date === today ? t.plan.today : short(x.date)}</p>
                    <p className="text-muted">{t.tutor.noPlan}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {x.groups.map((g) => (
                        <Link
                          key={g.id}
                          to={`/app/activities?group=${g.id}`}
                          className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[12.5px] font-medium hover:border-primary hover:text-primary"
                        >
                          {g.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* week grid */}
      <Card>
        <CardHeader
          title={t.tutor.week}
          subtitle={`${formatDate(week[0], locale, { day: 'numeric', month: 'short' })} – ${formatDate(week[6], locale, { day: 'numeric', month: 'short' })}`}
          icon={<CalendarRange />}
        />
        <div className="px-3 pb-4 sm:px-5">
          <div className="grid grid-cols-[3rem_repeat(7,minmax(0,1fr))] gap-1 sm:grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] sm:gap-1.5">
            <span />
            {week.map((day) => (
              <span
                key={day}
                className={cn('pb-1 text-center text-[11.5px] capitalize', day === today ? 'font-semibold text-primary' : 'text-muted')}
              >
                {formatDate(day, locale, { weekday: 'short' })}
                <span className="block tabular text-[13px] text-ink">{Number(day.slice(8))}</span>
              </span>
            ))}
            {(d?.groups ?? []).map((g) => (
              <Row key={g.id} group={g} week={week} today={today} on={on} />
            ))}
          </div>
          <p className="mt-3 text-[12px] text-faint">{t.tutor.weekHint}</p>
        </div>
      </Card>

      {/* bookings */}
      <Card>
        <CardHeader title={t.tutor.bookings} icon={<DoorOpen />} to="/app/spaces" toLabel={t.nav.spaces} />
        <ul className="divide-y divide-line-soft px-5 pb-3">
          {mine.length === 0 && <li className="py-3 text-[13.5px] text-muted">{t.spaces.noMine}</li>}
          {mine.slice(0, 6).map((b) => (
            <li key={b.id} className="flex items-center gap-3 py-2.5">
              <Sparkles className="size-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">
                  {spaceName(b.spaceId)} · {t.spaces.activities[b.activity]}
                </p>
                <p className="text-[12.5px] text-muted">
                  {short(b.date)}, {b.start}–{b.end} · {b.groupNames.join(', ')}
                </p>
                {b.guest && (
                  <div className="mt-1">
                    <GuestBadge guest={b.guest} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function Row({
  group,
  week,
  today,
  on,
}: {
  group: Group
  week: string[]
  today: string
  on: (groupId: string, date: string) => PlannedActivity[]
}) {
  const { t } = useI18n()
  return (
    <>
      <span className="self-center text-[12.5px] font-semibold">{group.name}</span>
      {week.map((day) => {
        const items = on(group.id, day)
        const first = items[0]
        const L = first && activityLook[first.activity]
        return (
          <Link
            key={day}
            to={`/app/activities?group=${group.id}`}
            title={items.map((p) => `${p.start} ${t.spaces.activities[p.activity]}`).join(', ') || t.plan.free}
            className={cn(
              'flex h-10 items-center justify-center rounded-[10px] transition-colors',
              L ? L.tone : day < today ? 'bg-[#f4f6fa]' : 'border border-dashed border-line hover:border-primary',
              day < today && 'opacity-55',
            )}
          >
            {L && <L.icon className="size-4" strokeWidth={1.8} />}
          </Link>
        )
      })}
    </>
  )
}
