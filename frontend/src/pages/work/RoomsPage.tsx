import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { RoomRow } from '@/core/db'
import { isoDay, mondayOf, plusDays } from '@/core/kit'
import type { OpResult } from '@/core/routes'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { FULL_FORM, Loaded, Row, Rows, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { cn, formatDate } from '@/utils'
import { clockNow } from '@/utils/clock'

type Room = OpResult<'rooms'>[number]

export default function RoomsPage() {
  const L = useL()
  const { day } = useFormat()
  const { user } = useAuth()
  const rooms = useOp('rooms')
  const bookings = useOp('roomBookings')
  const { act, busy } = useAct(bookings.reload)
  const [tab, setTab] = useState<'rooms' | 'mine' | 'waiting'>('rooms')
  const [params] = useSearchParams()
  const [picked, setPicked] = useState(params.get('room') ?? '')
  const [edit, setEdit] = useState<Room | 'new' | null>(null)
  const manager = user?.role === 'admin' || user?.role === 'office'
  const status = { pending: [L('Ждёт ответа', 'Жауап күтуде', 'Waiting'), 'primary'], approved: [L('Согласована', 'Келісілді', 'Approved'), 'success'], rejected: [L('Отклонена', 'Бас тартылды', 'Declined'), 'error'], cancelled: [L('Отменена', 'Болдырылмады', 'Cancelled'), 'neutral'] } as const
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'rooms', label: L('Кабинеты', 'Кабинеттер', 'Rooms') }, { value: 'mine', label: L('Мои брони', 'Брондауларым', 'My bookings') }, { value: 'waiting', label: L('Согласовать', 'Келісу', 'To approve'), count: bookings.data?.waiting.length || undefined }]} />
        {manager && <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setEdit('new')}>{L('Добавить помещение', 'Бөлме қосу', 'Add a room')}</Button>}
      </div>
      {tab === 'rooms' && <Loaded state={rooms}>{(list) => {
        const room = list.find((r) => r.id === picked) ?? list.find((r) => r.kind === 'hall') ?? list[0]
        return (
          <div className="grid gap-x-12 gap-y-5 lg:grid-cols-[240px_minmax(0,1fr)]">
            <ul className="max-lg:hidden">
              {list.map((r) => (
                <li key={r.id}>
                  <button aria-pressed={r.id === room.id} onClick={() => setPicked(r.id)} className={cn('flex w-full items-baseline justify-between gap-3 rounded-[8px] px-3 py-2 text-left text-[15px]', r.id === room.id ? 'bg-light font-semibold text-deep' : 'hover:bg-line-soft')}>
                    <span className="min-w-0 truncate">{r.name}</span>
                    <span className="tabular shrink-0 text-[14px] font-normal text-muted">{L(`${r.capacity} мест`, `${r.capacity} орын`, `${r.capacity} seats`)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="min-w-0 space-y-6">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] max-lg:hidden">{room.name}</h2>
              <div className="w-full sm:w-72 lg:hidden"><Select value={room.id} onChange={(e) => setPicked(e.target.value)} aria-label={L('Кабинет', 'Кабинет', 'Room')}>{list.map((r) => <option key={r.id} value={r.id}>{r.name}, {L(`${r.capacity} мест`, `${r.capacity} орын`, `${r.capacity} seats`)}</option>)}</Select></div>
              <p className="text-[14px] text-muted">{room.opens}–{room.closes}{room.responsible && L(`, отвечает ${room.responsible}`, `, жауапты ${room.responsible}`, `, kept by ${room.responsible}`)}{room.deputy && ` (${room.deputy})`}</p>
              {manager && <Button size="sm" variant="ghost" onClick={() => setEdit(room)}>{L('Изменить', 'Өзгерту', 'Edit')}</Button>}
            </div>
            <Week key={room.id} room={room} onBooked={bookings.reload} />
            </div>
          </div>
        )
      }}</Loaded>}
      {tab !== 'rooms' && <div className="max-w-3xl"><Loaded state={bookings}>{(b) => {
        const list = tab === 'mine' ? b.mine : b.waiting
        if (!list.length) return <p className="text-[14px] text-muted">{tab === 'mine' ? L('Броней нет', 'Брондау жоқ', 'No bookings') : L('Запросов к вам нет', 'Сізге сұраулар жоқ', 'Nothing waits for you')}</p>
        return <Rows>{list.map((x) => (
          <Row key={x.id} title={`${x.roomName}, ${day(x.date)}, ${x.start}–${x.end}`} meta={[x.purpose, tab === 'waiting' && x.authorName, x.note].filter(Boolean).join(' · ')}>
            {tab === 'mine' ? <><Badge tone={status[x.status][1]}>{status[x.status][0]}</Badge>{(x.status === 'pending' || x.status === 'approved') && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('cancelRoomBooking', { id: x.id }, L('Бронь отменена', 'Брондау болдырылмады', 'Booking cancelled'))}>{L('Отменить', 'Болдырмау', 'Cancel')}</Button>}</>
              : <><Button size="sm" loading={busy} onClick={() => act('decideBooking', { id: x.id, ok: true }, L('Согласовано', 'Келісілді', 'Approved'))}>{L('Согласовать', 'Келісу', 'Approve')}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => act('decideBooking', { id: x.id, ok: false }, L('Отклонено', 'Бас тартылды', 'Declined'))}>{L('Отклонить', 'Бас тарту', 'Decline')}</Button></>}
          </Row>
        ))}</Rows>
      }}</Loaded></div>}
      {edit && <RoomForm room={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onDone={rooms.reload} />}
    </div>
  )
}

function Week({ room, onBooked }: { room: Room; onBooked: () => void }) {
  const L = useL()
  const { locale } = useI18n()
  const now = isoDay(clockNow())
  const [monday, setMonday] = useState(mondayOf(now))
  const state = useOp('roomWeek', { id: room.id, monday })
  const [form, setForm] = useState<string | null>(null)
  return (
    <Section title={L('Занятость', 'Бос емес уақыты', 'What is taken')} hint={L('Уроки важнее броней: если в кабинет поставят урок, бронь снимется', 'Сабақ брондаудан маңызды: кабинетке сабақ қойылса, брондау алынады', 'Lessons come first: a booking is dropped if a lesson moves into the room')}
      action={<div className="flex items-center gap-1"><IconButton label={L('Раньше', 'Ертерек', 'Earlier')} onClick={() => setMonday(plusDays(monday, -7))}><ChevronLeft className="size-5" /></IconButton><IconButton label={L('Позже', 'Кейін', 'Later')} onClick={() => setMonday(plusDays(monday, 7))}><ChevronRight className="size-5" /></IconButton><Button size="sm" onClick={() => setForm(monday > now ? monday : now)}>{L('Забронировать', 'Брондау', 'Book')}</Button></div>}>
      <Loaded state={state}>
        {(w) => (
          <div className="grid gap-4 pt-3 md:min-h-56 md:grid-cols-7 md:gap-3">
            {Array.from({ length: 7 }, (_, i) => plusDays(monday, i)).map((date) => {
              const items = [...w.lessons.map((x) => ({ ...x, kind: 'lesson' as const })), ...w.bookings.map((x) => ({ ...x, kind: x.status }))].filter((x) => x.date === date).sort((a, b) => a.start.localeCompare(b.start))
              return (
                <div key={date} className={cn('min-w-0 space-y-1.5', date < now && 'opacity-60')}>
                  <h3 className={cn('text-[14px] font-semibold first-letter:uppercase', date === now && 'text-primary')}>{formatDate(date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}</h3>
                  {!items.length && <p className="text-[14px] text-muted">{L('Свободно', 'Бос', 'Free')}</p>}
                  {items.map((x) => <div key={`${x.kind}${x.start}${x.title}`} className={cn('rounded-[8px] px-2.5 py-2 text-[13px]', x.kind === 'lesson' ? 'bg-line-soft' : x.kind === 'approved' ? 'bg-light text-deep' : 'border border-dashed border-[#9fb0c6]')}><span className="tabular block font-semibold">{x.start}–{x.end}</span><span className="wrap-anywhere">{x.title}</span>{x.kind === 'pending' && <span className="block text-muted">{L('ждёт ответа', 'жауап күтуде', 'waiting')}</span>}</div>)}
                </div>
              )
            })}
          </div>
        )}
      </Loaded>
      {form && <BookForm room={room} date={form} onClose={() => setForm(null)} onDone={() => { state.reload(); onBooked() }} />}
    </Section>
  )
}
function BookForm({ room, date, onClose, onDone }: { room: Room; date: string; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { day } = useFormat()
  const toast = useToast()
  const { act, busy } = useAct(onDone)
  const [f, setF] = useState({ date, start: '15:00', end: '16:00', purpose: '' })
  const [weekly, setWeekly] = useState(false)
  const [until, setUntil] = useState(plusDays(date, 21))
  return (
    <Modal open onClose={onClose} title={L(`Забронировать: ${room.name}`, `Брондау: ${room.name}`, `Book: ${room.name}`)}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault()
        const r = await act('bookRoom', { roomId: room.id, ...f, until: weekly ? until : undefined })
        if (!r) return
        toast({ kind: 'success', title: r.status === 'approved' ? L('Забронировано', 'Брондалды', 'Booked') : L('Отправлено на согласование', 'Келісуге жіберілді', 'Sent for approval'), text: r.skipped.length ? L(`Заняты и пропущены: ${r.skipped.map(day).join(', ')}`, `Бос емес, өткізілді: ${r.skipped.map(day).join(', ')}`, `Taken and skipped: ${r.skipped.map(day).join(', ')}`) : undefined })
        onClose()
      }}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={L('Дата', 'Күні', 'Date')} htmlFor="rm-d"><Input id="rm-d" type="date" required min={isoDay(clockNow())} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label={L('С', 'Бастап', 'From')} htmlFor="rm-s"><Input id="rm-s" type="time" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label={L('До', 'Дейін', 'To')} htmlFor="rm-e"><Input id="rm-e" type="time" required value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
        </div>
        <Field label={L('Для чего', 'Не үшін', 'What for')} htmlFor="rm-p"><Input id="rm-p" required minLength={3} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} /></Field>
        <Checkbox checked={weekly} onChange={setWeekly} label={L('Каждую неделю', 'Апта сайын', 'Every week')} description={L('Занятые даты пропустим и скажем о них', 'Бос емес күндерді өткізіп, хабарлаймыз', 'Taken dates are skipped and listed')} />
        {weekly && <Field label={L('До какой даты', 'Қай күнге дейін', 'Until')} htmlFor="rm-u"><Input id="rm-u" type="date" min={f.date} value={until} onChange={(e) => setUntil(e.target.value)} /></Field>}
        <Button type="submit" loading={busy}>{L('Забронировать', 'Брондау', 'Book')}</Button>
      </form>
    </Modal>
  )
}
function RoomForm({ room, onClose, onDone }: { room?: Room; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { user } = useAuth()
  const { act, busy } = useAct(onDone)
  const people = useOp('people', undefined, user?.role !== 'admin')
  const [f, setF] = useState({ name: room?.name ?? '', kind: room?.kind ?? ('class' as RoomRow['kind']), capacity: String(room?.capacity ?? 26), responsibleId: room?.responsibleId ?? '', deputyId: room?.deputyId ?? '', opens: room?.opens ?? '08:00', closes: room?.closes ?? '20:00' })
  const kinds: Record<RoomRow['kind'], string> = { class: L('Кабинет', 'Кабинет', 'Classroom'), computer: L('Компьютерный', 'Компьютер', 'Computer room'), hall: L('Зал', 'Зал', 'Hall'), sport: L('Спортивный', 'Спорт', 'Sports'), common: L('Общее место', 'Ортақ орын', 'Common area') }
  const staff = people.data?.filter((p) => !['student', 'parent', 'applicant'].includes(p.role)) ?? []
  const who = (key: 'responsibleId' | 'deputyId', label: string) => <Field label={label} htmlFor={`rf-${key}`}><Select id={`rf-${key}`} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}><option value="">{L('Не назначен', 'Тағайындалмаған', 'Nobody')}</option>{staff.map((p) => <option key={p.id} value={p.id}>{p.lastName} {p.firstName}</option>)}</Select></Field>
  return (
    <Modal open onClose={onClose} title={room?.name ?? L('Новое помещение', 'Жаңа бөлме', 'New room')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('saveRoom', { ...f, id: room?.id, capacity: Number(f.capacity), responsibleId: f.responsibleId || undefined, deputyId: f.deputyId || undefined }, L('Сохранено', 'Сақталды', 'Saved'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Название', 'Атауы', 'Name')} htmlFor="rf-n"><Input id="rf-n" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label={L('Вид', 'Түрі', 'Kind')} htmlFor="rf-k"><Select id="rf-k" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as RoomRow['kind'] })}>{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label={L('Мест', 'Орын', 'Seats')} htmlFor="rf-c"><Input id="rf-c" inputMode="numeric" required value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label={L('Открыто', 'Ашық', 'Open')} htmlFor="rf-o"><div className="grid grid-cols-2 gap-2"><Input id="rf-o" type="time" value={f.opens} onChange={(e) => setF({ ...f, opens: e.target.value })} /><Input type="time" aria-label={L('До', 'Дейін', 'Until')} value={f.closes} onChange={(e) => setF({ ...f, closes: e.target.value })} /></div></Field>
          {user?.role === 'admin' && who('responsibleId', L('Отвечает', 'Жауапты', 'Kept by'))}
          {user?.role === 'admin' && who('deputyId', L('Замещает', 'Орынбасары', 'Deputy'))}
        </div>
        <Button type="submit" loading={busy}>{L('Сохранить', 'Сақтау', 'Save')}</Button>
      </form>
    </Modal>
  )
}

