import { useEffect, useState } from 'react'
import { CalendarDays, Check, Download, Users, ExternalLink } from 'lucide-react'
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
  ru: ['Ближайшие события','Мой календарь','Записаться','Отменить запись','Все даты','Демо · События и число участников условные. Запись действует в этом браузере, организатор её не получит.','Скачать .ics','Нет предстоящих событий','Не удалось сохранить запись','Мест не осталось','Свободно','Места ограничены','Участник','Группа','Подтверждаю участие','Вы записаны','Занято','Подтвердить отмену','После записи здесь появятся ваши события'],
  kz: ['Алдағы іс-шаралар','Менің күнтізбем','Тіркелу','Тіркеуден бас тарту','Барлық күндер','Демо · Іс-шаралар мен қатысушылар саны үлгі ретінде берілген. Тіркелім тек осы браузерде сақталады, ұйымдастырушыға жіберілмейді.','.ics жүктеу','Алдағы іс-шаралар жоқ','Тіркелімді сақтау мүмкін болмады','Бос орын жоқ','Бос орын','Орын саны шектеулі','Қатысушы','Топ','Қатысатынымды растаймын','Тіркелдіңіз','Толған орын','Бас тартуды растау','Тіркелген іс-шаралар осында көрсетіледі'],
  en: ['Upcoming events','My calendar','Register','Cancel registration','All dates','Demo · Sample events and counts. Reservations stay in this browser and do not reach organizers.','Download .ics','No upcoming events','Could not save registration','No seats left','Available','Limited seats','Participant','Group','I confirm my attendance','Registered','Booked','Confirm cancellation','Your registrations will appear here'],
}

export function LifeAgenda({ student }: { student: User }) {
  const { locale, t } = useI18n()
  const [title, mine, join, cancel, all, note, download, none, error, full, free, limited, name, group, confirm, done, taken, undo, empty] = labels[locale]
  const [bookings, setBookings] = useState<Bookings>({})
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [day, setDay] = useState('')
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
  const days = [...new Set(sorted.map(e => e.date))]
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

  if (events.loading) return <Card className="p-6"><SkeletonRows rows={4} /></Card>
  if (events.error) return <ErrorState message={t.common.error} onRetry={events.reload} />
  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
    <Card className="min-w-0 p-4 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {/* a short list needs no date filter */}
      {days.length > 6 && <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {['', ...days].map(d =>
          <button type="button" key={d} aria-pressed={day === d} onClick={() => setDay(d)}
            className={cn('shrink-0 rounded-xl px-3 py-2 text-sm font-medium', day === d ? 'bg-primary text-white' : 'bg-ice text-deep')}>
            {d ? date(sorted.find(e => e.date === d)!) : all}
          </button>)}
      </div>}
      {!sorted.length && <p className="py-4 text-muted">{none}</p>}
      <ul className="divide-y divide-line-soft">
        {sorted.filter(e => !day || day === e.date).map(e => {
          const { capacity, occupied, left } = seats(e.id, bookings)
          const booked = joined(e)
          return <li key={e.id} className="flex flex-wrap items-center gap-4 py-5">
            <div className="w-20 shrink-0">
              <span className="tabular block text-[40px] leading-none font-semibold tracking-[-0.04em]">{Number(e.date.slice(8))}</span>
              <span className="mt-1.5 block text-[13px] text-muted">{formatDate(e.date, locale, { day: 'numeric', month: 'short' }).replace(/\d+\s*/, '')} · {formatDate(e.date, locale, { weekday: 'short' })}</span>
            </div>
            <div className="min-w-[150px] flex-1">
              <h3 className="text-[17px] leading-snug font-semibold tracking-[-0.015em]">{e.title}</h3>
              <p className="mt-1 text-sm text-muted">{e.time} · {e.place}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                <Users className="size-4" />{taken} {occupied}/{capacity}
                <span className={cn('font-medium', left ? 'text-primary' : 'text-error')}>{left ? free + ' · ' + left : full}</span>
              </div>
              <div className="mt-2 h-1.5 max-w-56 overflow-hidden rounded-full bg-line-soft">
                <div className={cn('h-full rounded-full', left ? 'bg-primary' : 'bg-muted')} style={{width: occupied / capacity * 100 + '%'}} />
              </div>
            </div>
            <Button className="w-full sm:w-auto" variant={booked ? 'outline' : 'primary'} size="sm"
              disabled={!booked && !left} onClick={() => select(e)} aria-label={(booked ? cancel : join) + ' · ' + e.title}>
              {booked ? cancel : left ? join : full}
            </Button>
          </li>
        })}
      </ul>
      <p className="border-t border-line-soft pt-4 text-xs leading-relaxed text-muted">{note}</p>
      {failed && !selected && <p role="alert">{error}</p>}
    </Card>
    <Card className="space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="size-5 text-primary" />{mine}</h2>
      {!personal.length && <p className="text-sm text-muted">{empty}</p>}
      {personal.map(e => <button key={e.id} className="block w-full rounded-xl bg-ice p-3 text-left text-sm text-deep" onClick={() => select(e)}>
        <span className="flex items-center gap-1 text-xs"><Check className="size-4" />{done}</span>
        <strong className="my-1 block">{e.title}</strong>{date(e)} · {e.time}
      </button>)}
      {!!personal.length && <a download="JIHC-Life.ics" href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendarFile(personal))}
        className="flex items-center gap-2 text-sm font-semibold text-primary"><Download className="size-4" />{download}</a>}
      <a className="flex items-center gap-2 border-t border-line pt-4 text-sm font-medium text-primary" href="https://jihclubs.kz" target="_blank" rel="noopener noreferrer">JIHC Clubs <ExternalLink className="size-4" /></a>
    </Card>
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
  </div>
}
