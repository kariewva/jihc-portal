import { useEffect, useState } from 'react'
import { Check, Download, ExternalLink } from 'lucide-react'
import type { CollegeEvent, User } from '@/types'
import { useI18n } from '@/locales'
import { useAsync } from '@/hooks/useAsync'
import { contentService } from '@/services/content.service'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Modal } from '@/components/ui/Modal'
import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { cn, formatDate } from '@/utils'
import { agenda, calendarFile } from './calendar'
import { readBookings, reserve, seats, storageKey, type Bookings } from './booking'

const labels = {
  ru: ['Ближайшие события','Записаться','Отменить запись','Демо · События и число участников условные. Запись действует в этом браузере, организатор её не получит.','Скачать .ics','Нет предстоящих событий','Не удалось сохранить запись','Мест не осталось','Свободно','Места ограничены','Участник','Группа','Подтверждаю участие','Вы записаны','Занято','Подтвердить отмену'],
  kz: ['Алдағы іс-шаралар','Тіркелу','Тіркеуден бас тарту','Демо · Іс-шаралар мен қатысушылар саны үлгі ретінде берілген. Тіркелім тек осы браузерде сақталады, ұйымдастырушыға жіберілмейді.','.ics жүктеу','Алдағы іс-шаралар жоқ','Тіркелімді сақтау мүмкін болмады','Бос орын жоқ','Бос орын','Орын саны шектеулі','Қатысушы','Топ','Қатысатынымды растаймын','Тіркелдіңіз','Толған орын','Бас тартуды растау'],
  en: ['Upcoming events','Register','Cancel registration','Demo · Sample events and counts. Reservations stay in this browser and do not reach organizers.','Download .ics','No upcoming events','Could not save registration','No seats left','Available','Limited seats','Participant','Group','I confirm my attendance','Registered','Booked','Confirm cancellation'],
}

export function LifeAgenda({ student }: { student: User }) {
  const { locale, t } = useI18n()
  const [title, join, cancel, note, download, none, error, full, free, limited, name, group, confirm, done, taken, undo] = labels[locale]
  const [bookings, setBookings] = useState<Bookings>({})
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [selected, select] = useState<CollegeEvent>()
  const events = useAsync(() => contentService.getEvents(), [])
  useEffect(() => {
    function sync(e?: StorageEvent) {
      if (e?.key && e.key !== storageKey) return
      try { setBookings(readBookings()); setFailed(false) } catch { setFailed(true) }
    }
    sync()
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const list = (events.data ?? []).filter(e => Date.parse(e.date + 'T' + e.time + ':00+05:00') > Date.now())
  const sorted = agenda(list, list.map(e => e.id))
  const joined = (e: CollegeEvent) => !!bookings[e.id]?.includes(student.id)
  const personal = sorted.filter(joined)
  const date = (e: CollegeEvent) => formatDate(e.date, locale, { day: 'numeric', month: 'short' })
  const cancelling = selected && joined(selected)
  const count = selected && seats(selected.id, bookings)
  async function submit() {
    if (!selected || busy) return
    setBusy(true)
    try {
      const result = await reserve(selected, student.id, !cancelling)
      setBookings(result.bookings)
      setFailed(false)
      if (!result.full) select(undefined)
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  if (events.loading) return <Card className="p-5"><SkeletonRows rows={2} /></Card>
  if (events.error) return <ErrorState message={t.common.error} onRetry={events.reload} />
  return <Card className="p-4 md:p-5">
    <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="flex flex-wrap items-center gap-x-5 text-sm font-medium text-primary">
        {!!personal.length && <a download="JIHC-Life.ics" href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendarFile(personal))}
          className="flex min-h-9 items-center gap-2 hover:underline"><Download className="size-4" />{download}</a>}
        <a className="flex min-h-9 items-center gap-2 hover:underline" href="https://jihclubs.kz" target="_blank" rel="noopener noreferrer">JIHC Clubs <ExternalLink className="size-4" /></a>
      </div>
    </div>
    {!sorted.length && <p className="pt-3 text-muted">{none}</p>}
    <ul className="no-scrollbar -mx-4 mt-3 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 md:-mx-5 md:scroll-px-5 md:px-5">
      {sorted.map(e => {
        const { capacity, occupied, left } = seats(e.id, bookings)
        const booked = joined(e)
        return <li key={e.id} className="flex w-[210px] shrink-0 snap-start flex-col md:w-auto md:min-w-[190px] md:flex-1 md:basis-0">
          <p className="flex items-end gap-2">
            <span className="tabular text-[40px] leading-none font-semibold tracking-[-0.04em]">{Number(e.date.slice(8))}</span>
            <span className="text-[13px] leading-tight text-muted">{formatDate(e.date, locale, { weekday: 'short' })}<br />{date(e).replace(/\d+\s*/, '')}</span>
          </p>
          <h3 className="mt-3 leading-snug font-semibold">{e.title}</h3>
          <p className="mt-1 text-[13px] text-muted">{e.time} · {e.place}</p>
          <p className={cn('mt-1 mb-3 text-[13px]', left ? 'text-muted' : 'text-error')}>{taken} {occupied}/{capacity}</p>
          <Button className="mt-auto w-full" variant={booked ? 'outline' : 'secondary'} size="sm"
            icon={booked && <Check className="size-4" />}
            disabled={!booked && !left} onClick={() => select(e)} aria-label={(booked ? done + '. ' + cancel : left ? join : full) + ' · ' + e.title}>
            {booked ? done : left ? join : full}
          </Button>
        </li>
      })}
    </ul>
    {failed && !selected && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    <Modal open={!!selected} onClose={() => !busy && select(undefined)} title={cancelling ? cancel : join}>
      {selected && count && <form className="space-y-4 text-sm" onSubmit={e => { e.preventDefault(); void submit() }}>
        <div className="space-y-1 rounded-xl bg-ice p-4 text-deep">
          <h3 className="text-lg font-semibold">{selected.title}</h3>
          <p>{date(selected)} · {selected.time} · {selected.place}</p>
          <p>{limited} · {count.left ? free + ' ' + count.left + ' / ' + count.capacity : full}</p>
        </div>
        {cancelling || count.left ? <>
          <dl className="grid grid-cols-[auto_1fr] gap-3">
            <dt className="text-muted">{name}</dt><dd>{student.lastName} {student.firstName}</dd>
            <dt className="text-muted">{group}</dt><dd>{student.groupName ?? student.groupId}</dd>
          </dl>
          {!cancelling && <label className="flex gap-2"><input required type="checkbox" />{confirm}</label>}
          <p className="text-xs leading-relaxed text-muted">{note}</p>
          <Button type="submit" loading={busy} className="w-full" variant={cancelling ? 'danger' : 'primary'}>{cancelling ? undo : join}</Button>
        </> : <p role="alert">{full}</p>}
        {failed && <p role="alert" className="text-error">{error}</p>}
      </form>}
    </Modal>
  </Card>
}
