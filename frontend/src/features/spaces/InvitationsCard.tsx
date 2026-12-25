import { useState } from 'react'
import type { Booking, Space } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { spacesService } from '@/services/spaces.service'
import { Section } from '@/features/work/ui'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { fmt, formatDate } from '@/utils'

/**
 * Joint events the tutor's groups are invited to. Accepting keeps the group in the booking;
 * declining takes it out. Hidden when there is nothing to answer.
 */
export function InvitationsCard({ spaces, onAnswered }: { spaces?: Space[]; onAnswered?: () => void }) {
  const { t, locale } = useI18n()
  const toast = useToast()
  const list = useAsync<Booking[]>(() => spacesService.getInvitations(), [])
  const [busy, setBusy] = useState<string | null>(null)

  const answer = async (b: Booking, accept: boolean) => {
    setBusy(b.id)
    try {
      await spacesService.respondInvitation(b.id, accept)
      toast({
        kind: accept ? 'success' : 'info',
        title: accept ? t.tutor.acceptedToast : t.tutor.declinedToast,
        text: `${b.guest?.groupName} · ${t.spaces.activities[b.activity]}, ${b.start}–${b.end}`,
      })
      list.reload()
      onAnswered?.()
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(null)
    }
  }

  if (!list.data?.length) return null
  return (
    <Section title={t.tutor.invitations}>
      <ul className="divide-y divide-line-soft">
        {list.data.map((b) => {
          const space = spaces?.find((s) => s.id === b.spaceId)?.name ?? t.plan.hiddenSpace
          return (
            <li key={b.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-3.5">
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-[15px] font-medium">{fmt(t.tutor.invitedBy, { host: b.groupNames[0], guest: b.guest?.groupName ?? '' })}</p>
                <p className="mt-0.5 text-[14px] text-muted first-letter:uppercase">
                  {formatDate(b.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}, {b.start}–{b.end}, {t.spaces.activities[b.activity]}
                </p>
                <p className="text-[14px] text-muted">
                  {space}, {fmt(t.tutor.from, { tutor: b.bookedBy })}
                </p>
                {b.note && <p className="mt-0.5 text-[14px]">{b.note}</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="sm" loading={busy === b.id} onClick={() => answer(b, true)}>
                  {t.tutor.accept}
                </Button>
                <Button size="sm" variant="outline" disabled={busy === b.id} onClick={() => answer(b, false)}>
                  {t.tutor.decline}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
