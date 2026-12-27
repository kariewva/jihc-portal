import { studyCopy } from '@/features/study/copy'
import { USE_MOCKS } from '@/services/config'
import { Input, Select } from '@/components/ui/Input'
import { useEffect, useState, useRef } from 'react'
import { CalendarDays, Check, Download, ExternalLink, MapPin, Clock, Code2, Music2, Volleyball, BriefcaseBusiness } from 'lucide-react'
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

const categoryIcon = { academic: Code2, culture: Music2, sport: Volleyball, career: BriefcaseBusiness }
const agendaCopy = {
  ru: { title: 'Афиша JIHC', upcoming: 'Предстоящие мероприятия', details: 'Подробнее и регистрация', registered: 'Место забронировано', description: 'Выбери событие, проверь свободные места и добавь его в свой календарь.' },
  kz: { title: 'JIHC афишасы', upcoming: 'Алдағы іс-шаралар', details: 'Толығырақ және тіркелу', registered: 'Орын брондалды', description: 'Іс-шараны таңдап, бос орындарды тексер және күнтізбеңе қос.' },
  en: { title: 'JIHC events', upcoming: 'Upcoming events', details: 'Details and registration', registered: 'Spot reserved', description: 'Choose an event, check available seats and add it to your calendar.' },
}

export function LifeAgenda({ student, expanded = false, eventId }: { student: User; expanded?: boolean; eventId?: string }) {
  const { locale, t } = useI18n()
  const [title, mine, join, cancel, , note, download, none, error, full, free, limited, name, group, confirm, done, taken, undo, empty] = labels[locale]
  const [bookings, setBookings] = useState<Bookings>({})
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [selected, select] = useState<CollegeEvent>()
  const copy = agendaCopy[locale]
  const w = studyCopy[locale]
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const opened = useRef<string | undefined>(undefined)
  const [registration, setRegistration] = useState<string | null>(null)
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
  const history = (events.data ?? []).filter(e => !list.includes(e) && joined(e)).sort((a,b)=>b.date.localeCompare(a.date))
  const filtered = sorted.filter(e => (!search || [e.title,e.place].join(' ').toLowerCase().includes(search.toLowerCase())) &&
    (filter === 'all' || (filter === 'registered' ? joined(e) : seats(e.id,bookings).left > 0 && !joined(e))))
  useEffect(() => {
    if (!eventId || opened.current === eventId || !events.data || !USE_MOCKS || student.role !== 'student') return
    const match = events.data.find(e => e.id === eventId && Date.parse(e.date + 'T' + e.time + ':00+05:00') > Date.now())
    if (match) { opened.current = eventId; select(match) }
  }, [eventId, events.data, student.role])
  const date = (e: CollegeEvent) => formatDate(e.date, locale, { day: 'numeric', month: 'short' })
  const cancelling = selected && joined(selected)
  const count = selected && seats(selected.id, bookings)
  async function submit() {
    if (!selected || busy || !USE_MOCKS) return
    setBusy(true)
    try {
      const result = await reserve(selected, student.id, !cancelling)
      setBookings(result.bookings)
      setFailed(false)
      if (!result.full) { setRegistration(cancelling ? null : selected.title); select(undefined) }
    } catch { setFailed(true) } finally { setBusy(false) }
  }

  if (events.loading) return <Card className="p-6"><SkeletonRows rows={4} /></Card>
  if (events.error) return <ErrorState message={t.common.error} onRetry={events.reload} />
  return <div className="space-y-4">
    {expanded && <>
      <header className="overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-ice via-surface to-light p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-primary text-white"><CalendarDays className="size-8" /></span>
          <div><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{copy.title}</h2><p className="mt-1 max-w-lg text-sm text-muted">{copy.description}</p></div>
        </div>
      </header>
      {registration && <div role="status" className="flex items-center gap-2 rounded-2xl bg-ice p-4 text-sm text-deep"><Check className="size-5 shrink-0" /><span><strong>{copy.registered}:</strong> {registration}</span></div>}
      <h2 className="text-lg font-semibold">{copy.upcoming}</h2>
      <div className="flex flex-wrap gap-2"><Input aria-label={w.search} placeholder={w.search} value={search} onChange={e=>setSearch(e.target.value)}/><Select aria-label={w.statusAll} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">{w.all}</option><option value="available">{w.available}</option><option value="registered">{w.registered}</option></Select></div>
      {!filtered.length && <Card className="p-5 text-muted">{w.noEvents}</Card>}
      <div className="grid gap-4 sm:grid-cols-2">
        {filtered.map(e => {
          const { capacity, occupied, left } = seats(e.id, bookings)
          const booked = joined(e)
          const Icon = categoryIcon[e.category]
          return <Card key={e.id} className="flex min-w-0 flex-col overflow-hidden">
            <div className="relative flex min-h-28 items-center justify-between gap-3 overflow-hidden bg-gradient-to-br from-light to-ice px-5 py-4">
              <div className="relative z-10 rounded-2xl bg-surface px-4 py-2 text-center text-deep shadow-sm">
                <p className="text-3xl font-bold tabular-nums">{Number(e.date.slice(8))}</p>
                <p className="text-xs font-medium">{formatDate(e.date, locale, {month: 'long'})}</p>
              </div>
              <Icon className="size-20 rotate-[-8deg] text-primary/40" strokeWidth={1.4} />
            </div>
            <div className="flex flex-1 flex-col gap-3 p-5">
              <h3 className="text-lg font-semibold leading-snug">{e.title}</h3>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                <span className="flex items-center gap-1.5"><Clock className="size-4" />{e.time}</span>
                <span className="flex items-center gap-1.5"><MapPin className="size-4" />{e.place}</span>
              </div>
              <div className="mt-auto space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted"><span>{taken} {occupied}/{capacity}</span><strong className={left ? 'text-primary' : 'text-error'}>{left ? free + ' · ' + left : full}</strong></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line-soft"><div className={cn('h-full rounded-full', left ? 'bg-primary' : 'bg-muted')} style={{width: Math.min(100, occupied / capacity * 100) + '%'}} /></div>
              </div>
              {student.role === 'student' && USE_MOCKS && <Button className="w-full" variant={booked ? 'outline' : 'primary'} disabled={!booked && !left}
                onClick={() => select(e)} aria-label={(booked ? cancel : left ? join : full) + ' · ' + e.title}>
                {booked ? cancel : left ? copy.details : full}
              </Button>}
            </div>
          </Card>
        })}
      </div>
      <p className="text-xs leading-relaxed text-muted">{USE_MOCKS ? note : w.unavailable}</p>
    </>}
    {!expanded &&
    <Card className="min-w-0 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {!sorted.length && <p className="py-4 text-muted">{none}</p>}
      <ul className="divide-y divide-line-soft">
        {sorted.map(e => {
          const { capacity, occupied, left } = seats(e.id, bookings)
          const booked = joined(e)
          return <li key={e.id} className="space-y-1.5 py-3">
            <p className="text-xs font-medium text-primary">{date(e)} · {e.time} · {e.place}</p>
            <h3 className="text-sm font-semibold leading-snug">{e.title}</h3>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <div className="text-xs leading-snug text-muted">
                <p>{taken} {occupied}/{capacity}</p>
                <p className={cn('font-medium', left ? 'text-primary' : 'text-error')}>{left ? free + ' · ' + left : full}</p>
              </div>
              {student.role === 'student' && USE_MOCKS && <Button variant={booked ? 'outline' : 'secondary'} size="sm"
                disabled={!booked && !left} onClick={() => select(e)} aria-label={(booked ? cancel : left ? join : full) + ' · ' + e.title}>
                {booked ? cancel : left ? join : full}
              </Button>}
            </div>
          </li>
        })}
      </ul>
      <p className="border-t border-line-soft pt-4 text-xs leading-relaxed text-muted">{USE_MOCKS ? note : w.unavailable}</p>
      {failed && !selected && <p role="alert">{error}</p>}
    </Card>
    }
    {student.role === 'student' && <Card className="space-y-4 p-5">
      <h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="size-5 text-primary" />{mine}</h2>
      {!personal.length && <p className="text-sm text-muted">{empty}</p>}
      {personal.map(e => <button key={e.id} className="block w-full rounded-xl bg-ice p-3 text-left text-sm text-deep" onClick={() => select(e)}>
        <span className="flex items-center gap-1 text-xs"><Check className="size-4" />{done}</span>
        <strong className="my-1 block">{e.title}</strong>{date(e)} · {e.time}
      </button>)}
      {!!personal.length && <a download="JIHC-Life.ics" href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendarFile(personal))}
        className="flex items-center gap-2 text-sm font-semibold text-primary"><Download className="size-4" />{download}</a>}
      {expanded && !!history.length && <div className="border-t border-line pt-3"><h3 className="font-semibold mb-2">{w.historyRegistration}</h3>{history.map(e=><p key={e.id} className="text-sm py-1">{e.title} · {date(e)}</p>)}</div>}
      <a className="flex items-center gap-2 border-t border-line pt-4 text-sm font-medium text-primary" href="https://jihclubs.kz" target="_blank" rel="noopener noreferrer">JIHC Clubs <ExternalLink className="size-4" /></a>
    </Card>}
    <Modal open={!!selected} onClose={() => !busy && select(undefined)} title={cancelling ? cancel : join} size="lg">
      {selected && count && <form className="space-y-4 text-sm" onSubmit={e => { e.preventDefault(); void submit() }}>
        <div className="space-y-3 rounded-2xl bg-gradient-to-br from-ice to-light p-5 text-deep">
          <CalendarDays className="size-7 text-primary" />
          <h3 className="text-xl font-semibold">{selected.title}</h3>
          <p className="flex flex-wrap items-center gap-2"><Clock className="size-4" />{date(selected)} · {selected.time}<MapPin className="ml-1 size-4" />{selected.place}</p>
          <p className="font-medium">{limited} · {count.left ? free + ' ' + count.left + ' / ' + count.capacity : full}</p>
        </div>
        {cancelling || count.left ? <>
          <dl className="grid grid-cols-[auto_1fr] gap-3">
            <dt className="text-muted">{name}</dt><dd>{student.lastName} {student.firstName}</dd>
            <dt className="text-muted">{group}</dt><dd>{student.groupName ?? student.groupId}</dd>
          </dl>
          {!cancelling && <label className="flex gap-2"><input required type="checkbox" />{confirm}</label>}
          <p className="text-xs leading-relaxed text-muted">{USE_MOCKS ? note : w.unavailable}</p>
          <Button type="submit" loading={busy} className="w-full" variant={cancelling ? 'danger' : 'primary'}>{cancelling ? undo : join}</Button>
        </> : <p role="alert">{full}</p>}
        {failed && <p role="alert" className="text-error">{error}</p>}
      </form>}
    </Modal>
  </div>
}
