import type { MouseEvent } from 'react'
import { Coffee, Flame, Goal, Sofa, Tent, type LucideIcon } from 'lucide-react'
import type { Booking, BusyKind, GroupBusy, Invitation, Space, SpaceKind } from '@/types'
import { Badge } from '@/components/ui/Badge'
import { BOOKING_CLOSE, BOOKING_OPEN } from '@/services/spaces.service'
import { useI18n } from '@/locales'
import { cn, fmt, minutesOf } from '@/utils'

const OPEN = minutesOf(BOOKING_OPEN)
const SPAN = minutesOf(BOOKING_CLOSE) - OPEN
const pct = (m: number) => `${((Math.min(Math.max(m, OPEN), OPEN + SPAN) - OPEN) / SPAN) * 100}%`

const kindLook: Record<SpaceKind, { icon: LucideIcon; bg: string; fg: string }> = {
  room: { icon: Sofa, bg: 'from-[#dce8ff] via-[#eef4ff] to-[#f8fbff]', fg: 'text-primary' },
  field: { icon: Goal, bg: 'from-[#d6f2e2] via-[#ebf8f0] to-[#f7fcf9]', fg: 'text-success' },
  tapchan: { icon: Tent, bg: 'from-[#d9f0f2] via-[#ecf8f9] to-[#f7fcfc]', fg: 'text-[#0f7f8c]' },
  mangal: { icon: Flame, bg: 'from-[#ffe2d2] via-[#fff0e7] to-[#fff9f5]', fg: 'text-[#d9622b]' },
  coffee: { icon: Coffee, bg: 'from-[#f0e4d8] via-[#f8f1ea] to-[#fcf9f6]', fg: 'text-[#8a5a35]' },
}

/** The space photo from the backend, or a soft placeholder by kind until there is one */
export function SpacePhoto({ space, className }: { space: Space; className?: string }) {
  const { t } = useI18n()
  const look = kindLook[space.kind]
  if (space.photoUrl) return <img src={space.photoUrl} alt={space.name} className={cn('object-cover', className)} />
  return (
    <div className={cn('relative flex items-center justify-center overflow-hidden bg-gradient-to-br', look.bg, className)}>
      <look.icon className={cn('size-12 opacity-80', look.fg)} strokeWidth={1.4} />
      <span className="absolute bottom-2 left-3 text-[11px] font-medium text-muted/80">{t.spaces.noPhoto}</span>
    </div>
  )
}

/**
 * One day of a space as a horizontal bar from opening to lights-out.
 * Booked spans are filled; clicking a free spot reports its time.
 */
export function DayBar({
  bookings,
  nowMinute,
  onPick,
  labels,
  preview,
  className,
}: {
  bookings: Booking[]
  /** the time being booked, drawn as an outline */
  preview?: { start: string; end: string }
  /** draws the "now" line on today's bar */
  nowMinute?: number
  onPick?: (minute: number) => void
  labels?: boolean
  className?: string
}) {
  const { t } = useI18n()
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onPick) return
    const r = e.currentTarget.getBoundingClientRect()
    const m = OPEN + ((e.clientX - r.left) / r.width) * SPAN
    if (bookings.some((b) => m >= minutesOf(b.start) && m < minutesOf(b.end))) return
    onPick(Math.floor(m / 30) * 30)
  }
  return (
    <div className={className}>
      <div
        onClick={pick}
        className={cn('relative h-7 overflow-hidden rounded-[8px] bg-[#eef3fb]', onPick && 'cursor-pointer hover:bg-[#e6eefa]')}
      >
        {[12, 16, 20].map((h) => (
          <span key={h} className="absolute inset-y-0 w-px bg-white" style={{ left: pct(h * 60) }} aria-hidden />
        ))}
        {bookings.map((b) => (
          <span
            key={b.id}
            title={`${b.start}–${b.end} · ${t.spaces.activities[b.activity]} · ${b.groupNames.join(', ')}`}
            className={cn(
              'absolute inset-y-1 flex items-center overflow-hidden rounded-[6px] px-1.5 text-[13px] whitespace-nowrap text-white',
              // a joint event still waiting for the second group is drawn lighter
              b.guest?.status === 'pending' ? 'bg-primary/55' : 'bg-primary',
            )}
            style={{ left: pct(minutesOf(b.start)), width: `calc(${pct(minutesOf(b.end))} - ${pct(minutesOf(b.start))})` }}
          >
            <span className="max-sm:hidden">{b.start}</span>
          </span>
        ))}
        {preview && minutesOf(preview.end) > minutesOf(preview.start) && (
          <span
            className="absolute inset-y-0.5 rounded-[7px] border-2 border-dashed border-primary bg-primary/10"
            style={{
              left: pct(minutesOf(preview.start)),
              width: `calc(${pct(minutesOf(preview.end))} - ${pct(minutesOf(preview.start))})`,
            }}
            aria-hidden
          />
        )}
        {nowMinute !== undefined && nowMinute > OPEN && nowMinute < OPEN + SPAN && (
          <span className="absolute inset-y-0 w-0.5 bg-error" style={{ left: pct(nowMinute) }} aria-hidden />
        )}
      </div>
      {labels && (
        <div className="tabular @container relative mt-1 h-4 text-[13px] text-muted">
          {[8, 12, 16, 20].map((h) => (
            <span
              key={h}
              // on a narrow bar 20:00 would run into 22:30
              className={cn('absolute -translate-x-1/2 first:translate-x-0', h === 20 && 'hidden @[18rem]:inline')}
              style={{ left: pct(h * 60) }}
            >
              {String(h).padStart(2, '0')}:00
            </span>
          ))}
          <span className="absolute right-0">{BOOKING_CLOSE}</span>
        </div>
      )}
    </div>
  )
}

const busyTone: Record<BusyKind, string> = {
  lesson: 'bg-[#c9d3e3] text-ink',
  extra: 'bg-[#c9d3e3] text-ink',
  elective: 'bg-[#dbe2ee] text-ink',
  etude: 'bg-[#f6d9a8] text-[#7a4b00]',
  booking: 'bg-primary text-white',
  activity: 'bg-primary text-white',
}

/** One group's day: lessons grey, etudes amber, other bookings blue, the new booking outlined */
export function GroupBar({ items, preview, clash }: { items: GroupBusy[]; preview: { start: string; end: string }; clash: boolean }) {
  const { t } = useI18n()
  const ok = minutesOf(preview.end) > minutesOf(preview.start)
  return (
    <div className="relative h-6 overflow-hidden rounded-[7px] bg-[#eef3fb]">
      {items.map((b, i) => (
        <span
          key={i}
          title={`${t.spaces.busyKinds[b.kind]} · ${b.start}–${b.end}`}
          className={cn('absolute inset-y-0.5 rounded-[5px]', busyTone[b.kind])}
          style={{ left: pct(minutesOf(b.start)), width: `calc(${pct(minutesOf(b.end))} - ${pct(minutesOf(b.start))})` }}
        />
      ))}
      {ok && (
        <span
          className={cn(
            'absolute inset-y-0 rounded-[7px] border-2 border-dashed',
            clash ? 'border-error bg-error/10' : 'border-success bg-success/10',
          )}
          style={{ left: pct(minutesOf(preview.start)), width: `calc(${pct(minutesOf(preview.end))} - ${pct(minutesOf(preview.start))})` }}
          aria-hidden
        />
      )}
    </div>
  )
}

/** Where the invited group of a joint event stands */
export function GuestBadge({ guest }: { guest?: Invitation }) {
  const { t } = useI18n()
  if (!guest) return null
  const [tone, text] =
    guest.status === 'pending'
      ? (['warning', t.spaces.guestPending] as const)
      : guest.status === 'accepted'
        ? (['success', t.spaces.guestAccepted] as const)
        : (['error', t.spaces.guestDeclined] as const)
  return <Badge tone={tone}>{fmt(text, { group: guest.groupName })}</Badge>
}
