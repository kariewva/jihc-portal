import { ButtonLink } from '@/components/ui/Button'
import { DormTonight } from '@/features/tutor/DormTonight'
import { Link } from 'react-router-dom'
import type { Booking, Group, GroupBusy, PlannedActivity, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { useNow } from '@/hooks/useNow'
import { activitiesService } from '@/services/activities.service'
import { spacesService } from '@/services/spaces.service'
import { tutorService } from '@/services/tutor.service'
import { GuestBadge } from '@/features/spaces/SpaceParts'
import { InvitationsCard } from '@/features/spaces/InvitationsCard'
import { Section } from '@/features/work/ui'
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
  const clashes = (d?.plan ?? []).filter((p) => p.date >= today).flatMap((p) => findConflicts({ ...p, groupIds: [p.groupId] }, d?.busy ?? []).warnings.map((w) => ({ p, w })))
  const soon = Array.from({ length: LOOKAHEAD }, (_, i) => toISODate(addDays(now, i)))
  const gaps = soon.map((date) => ({ date, groups: (d?.groups ?? []).filter((g) => on(g.id, date).length === 0) })).filter((x) => x.groups.length)
  const mine = (d?.bookings ?? []).filter((b) => b.bookedById === user?.id)

  if (desk.loading && !d) return <SkeletonRows rows={6} />
  const link = (to: string, label: string) => (
    <Link to={to} className="text-[14px] font-medium text-primary hover:text-deep">
      {label}
    </Link>
  )
  const plan = (g: Group) => `/app/activities?group=${g.id}`

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/app/dorm">{t.nav.dorm}</ButtonLink>
        <ButtonLink variant="outline" to="/app/rooms">{t.nav.rooms}</ButtonLink>
        <ButtonLink variant="outline" to="/app/activities">{t.nav.activities}</ButtonLink>
        {user?.gender&&<ButtonLink variant="outline" to={user.gender==='male'?'/app/boys':'/app/girls'}>{user.gender==='male'?'JIHC Boys':'JIHC Girls'}</ButtonLink>}
      </div>
      <DormTonight />
      <InvitationsCard spaces={d?.spaces} onAnswered={desk.reload} />

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[3fr_2fr]">
        <Section title={t.tutor.tonight} action={link('/app/activities', t.tutor.openPlan)}>
          <ul className="divide-y divide-line-soft">
            {(d?.groups ?? []).map((g) => {
              const items = on(g.id, today)
              return (
                <li key={g.id} className="grid grid-cols-[56px_1fr] gap-x-4 py-3.5 text-[15px]">
                  <b className="font-semibold">{g.name}</b>
                  <div>
                    {items.map((p) => (
                      <p key={p.id}>
                        <span className="font-medium">
                          <span className="tabular">{p.start}</span> {t.spaces.activities[p.activity]}
                        </span>
                        <span className="text-muted">, {placeOf(p)}</span>
                      </p>
                    ))}
                    {!items.length && (
                      <p>
                        <span className="text-muted">{t.tutor.notPlanned}. </span>
                        {link(plan(g), t.plan.add)}
                      </p>
                    )}
                    <p className="mt-0.5 text-[14px] text-muted">{status(g.id)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </Section>

        <Section title={t.tutor.attention}>
          <ul className="divide-y divide-line-soft text-[15px]">
            {!clashes.length && !gaps.length && <li className="py-3.5 text-muted">{t.tutor.allClear}</li>}
            {clashes.map(({ p, w }, i) => (
              <li key={`c${i}`}>
                <Link to={`/app/activities?group=${p.groupId}`} className="block py-3.5 hover:text-primary">
                  <b className="font-medium text-warning">
                    {p.groupName}, {short(p.date)}
                  </b>
                  <span className="mt-0.5 block text-[14px]">
                    {fmt(t.tutor.clash, { what: t.spaces.activities[p.activity], time: `${p.start}–${p.end}`, with: t.spaces.busyKinds[w.kind], at: `${w.start}–${w.end}` })}
                  </span>
                </Link>
              </li>
            ))}
            {gaps.map((x) => (
              <li key={x.date} className="py-3.5">
                <p className="font-medium first-letter:uppercase">{x.date === today ? t.plan.today : short(x.date)}</p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-[14px] text-muted">
                  {t.tutor.noPlan}
                  {x.groups.map((g) => (
                    <Link key={g.id} to={plan(g)} className="font-medium text-primary hover:text-deep">
                      {g.name}
                    </Link>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section title={t.tutor.week}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed text-left align-top">
            <thead>
              <tr className="border-b border-line text-[14px]">
                <th className="w-16 py-2.5 font-normal text-muted">{t.common.group}</th>
                {week.map((day) => (
                  <th key={day} className={cn('py-2.5 pr-3 font-semibold capitalize', day === today ? 'text-primary' : day < today && 'font-normal text-muted')}>
                    {formatDate(day, locale, { weekday: 'short', day: 'numeric' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {(d?.groups ?? []).map((g) => (
                <tr key={g.id} className="align-top text-[14px]">
                  <th className="py-3 text-[15px] font-semibold">{g.name}</th>
                  {week.map((day) => {
                    const items = on(g.id, day)
                    return (
                      <td key={day} className={cn('py-3 pr-3', day < today && 'text-muted')}>
                        <Link to={plan(g)} className="block hover:text-primary">
                          {items.map((p) => (
                            <span key={p.id} className="block">
                              <span className="tabular text-muted">{p.start}</span> <span className="wrap-anywhere">{t.spaces.activities[p.activity]}</span>
                            </span>
                          ))}
                          {!items.length && <span className="text-muted">{t.plan.free}</span>}
                        </Link>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title={t.tutor.bookings} action={link('/app/spaces', t.nav.spaces)}>
        {!mine.length && <p className="py-3.5 text-[15px] text-muted">{t.spaces.noMine}</p>}
        <ul className="divide-y divide-line-soft">
          {mine.slice(0, 6).map((b) => (
            <li key={b.id} className="grid gap-x-6 py-3 text-[15px] sm:grid-cols-[200px_1fr_1fr]">
              <span className="tabular text-muted first-letter:uppercase">
                {short(b.date)}, {b.start}–{b.end}
              </span>
              <span className="font-medium">
                {t.spaces.activities[b.activity]}, {spaceName(b.spaceId)}
              </span>
              <span className="flex flex-wrap items-baseline gap-x-3">
                {b.groupNames.join(', ')}
                {b.guest && <GuestBadge guest={b.guest} />}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
