import { useState } from 'react'
import { Plus } from 'lucide-react'
import { isoDay } from '@/core/kit'
import type { OpResult } from '@/core/routes'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Loaded, Note, Row, Rows, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import type { CollegeEvent } from '@/types'
import { clockNow } from '@/utils/clock'

type Event = OpResult<'events'>[number]
const startOf = (e: Event) => Date.parse(`${e.date}T${e.time}:00+05:00`)

function useKinds(): [CollegeEvent['category'], string][] {
  const L = useL()
  return [
    ['academic', L('Учёба', 'Оқу', 'Study')],
    ['culture', L('Культура', 'Мәдениет', 'Culture')],
    ['sport', L('Спорт', 'Спорт', 'Sport')],
    ['career', L('Карьера', 'Мансап', 'Career')],
  ]
}

export default function EventsPage() {
  const L = useL()
  const list = useOp('events')
  const [editing, setEditing] = useState<Event | 'new'>()
  const [opened, setOpened] = useState<string>()
  const now = clockNow().getTime()
  const open = list.data?.find((e) => e.id === opened)
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Note>
          {L(
            'Студенты видят мероприятие сразу и записываются сами.',
            'Студенттер іс-шараны бірден көреді және өздері тіркеледі.',
            'Students see an event at once and register themselves.',
          )}
        </Note>
        <Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
          {L('Новое мероприятие', 'Жаңа іс-шара', 'New event')}
        </Button>
      </div>
      <Loaded state={list}>
        {(all) => {
          const coming = all.filter((e) => startOf(e) > now)
          const past = all.filter((e) => startOf(e) <= now && e.canEdit).reverse()
          return (
            <div className="space-y-10">
              <Section title={L('Предстоящие', 'Алдағы', 'Upcoming')}>
                {coming.length ? (
                  <List items={coming} onOpen={setOpened} />
                ) : (
                  <p className="py-4 text-[15px] text-muted">{L('Пока ничего не запланировано', 'Әзірге ештеңе жоспарланбаған', 'Nothing is planned yet')}</p>
                )}
              </Section>
              {past.length > 0 && (
                <Section title={L('Прошедшие', 'Өткендер', 'Past')}>
                  <List items={past} onOpen={setOpened} />
                </Section>
              )}
            </div>
          )
        }}
      </Loaded>
      <Modal open={!!open && !editing} onClose={() => setOpened(undefined)} title={open?.title} size="lg">
        {open && (
          <Details
            key={open.id}
            event={open}
            ahead={startOf(open) > now}
            onEdit={() => setEditing(open)}
            onGone={() => {
              setOpened(undefined)
              list.reload()
            }}
          />
        )}
      </Modal>
      <Modal
        open={!!editing}
        onClose={() => setEditing(undefined)}
        title={editing === 'new' ? L('Новое мероприятие', 'Жаңа іс-шара', 'New event') : L('Изменить мероприятие', 'Іс-шараны өзгерту', 'Edit event')}
      >
        {editing && (
          <EventForm
            event={editing === 'new' ? undefined : editing}
            onDone={() => {
              setEditing(undefined)
              list.reload()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function useSeats() {
  const L = useL()
  return (e: Event) =>
    e.capacity === undefined
      ? L(`записались: ${e.taken}`, `тіркелді: ${e.taken}`, `registered: ${e.taken}`)
      : L(`записались ${e.taken} из ${e.capacity}`, `${e.capacity} орыннан ${e.taken} тіркелді`, `${e.taken} of ${e.capacity} registered`)
}

function List({ items, onOpen }: { items: Event[]; onOpen: (id: string) => void }) {
  const L = useL()
  const { day } = useFormat()
  const seats = useSeats()
  return (
    <Rows>
      {items.map((e) => (
        <Row key={e.id} title={e.title} meta={[`${day(e.date)}, ${e.time}`, e.place, e.authorName].filter(Boolean).join(' · ')}>
          <span className="tabular text-[14px] text-muted">{seats(e)}</span>
          {e.canEdit && (
            <Button size="sm" variant="outline" aria-label={`${L('Открыть', 'Ашу', 'Open')}: ${e.title}`} onClick={() => onOpen(e.id)}>
              {L('Открыть', 'Ашу', 'Open')}
            </Button>
          )}
        </Row>
      ))}
    </Rows>
  )
}

function Details({ event: e, ahead, onEdit, onGone }: { event: Event; ahead: boolean; onEdit: () => void; onGone: () => void }) {
  const L = useL()
  const { day, moment } = useFormat()
  const seats = useSeats()
  const guests = useOp('eventGuests', { id: e.id })
  const { act, busy } = useAct()
  const [asking, setAsking] = useState(false)
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-[14px] text-muted">
          {day(e.date)}, {e.time} · {e.place}
        </p>
        {e.about && <p className="text-[15px] leading-relaxed whitespace-pre-wrap wrap-anywhere">{e.about}</p>}
      </div>
      {ahead && !asking && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onEdit}>
            {L('Изменить', 'Өзгерту', 'Edit')}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking(true)}>
            {L('Отменить мероприятие', 'Іс-шараны болдырмау', 'Cancel event')}
          </Button>
        </div>
      )}
      {asking && (
        <div className="space-y-3 border-y border-line py-4">
          <p className="text-[15px]">
            {L('Мероприятие исчезнет из афиши.', 'Іс-шара афишадан өшеді.', 'The event will disappear from the list.')}{' '}
            {e.taken > 0 && L(`Записавшиеся (${e.taken}) получат уведомление.`, `Тіркелгендер (${e.taken}) хабарлама алады.`, `Those registered (${e.taken}) will be notified.`)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="danger"
              loading={busy}
              onClick={async () => {
                if (await act('cancelEvent', { id: e.id }, L('Мероприятие отменено', 'Іс-шара болмайды', 'Event cancelled'))) onGone()
              }}
            >
              {L('Да, отменить', 'Иә, болдырмау', 'Yes, cancel it')}
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setAsking(false)}>
              {L('Оставить', 'Қалдыру', 'Keep it')}
            </Button>
          </div>
        </div>
      )}
      <Section title={L('Кто записался', 'Кім тіркелді', 'Who registered')} action={<span className="tabular text-[14px] text-muted">{seats(e)}</span>}>
        <Loaded state={guests} empty={L('Пока никто не записался', 'Әзірге ешкім тіркелген жоқ', 'Nobody has registered yet')}>
          {(rows) => (
            <Rows>
              {rows.map((s) => (
                <Row key={s.id} title={s.fullName} meta={s.groupName}>
                  <span className="text-[14px] text-muted">{moment(s.at)}</span>
                </Row>
              ))}
            </Rows>
          )}
        </Loaded>
      </Section>
    </div>
  )
}

function EventForm({ event, onDone }: { event?: Event; onDone: () => void }) {
  const L = useL()
  const kinds = useKinds()
  const { act, busy } = useAct()
  const [form, setForm] = useState({
    title: event?.title ?? '',
    about: event?.about ?? '',
    date: event?.date ?? '',
    time: event?.time ?? '15:00',
    place: event?.place ?? '',
    category: event?.category ?? 'culture',
    capacity: event?.capacity?.toString() ?? '',
  })
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        const input = { ...form, id: event?.id, capacity: form.capacity ? Number(form.capacity) : undefined }
        if (
          await act(
            'saveEvent',
            input,
            event ? L('Изменения сохранены', 'Өзгерістер сақталды', 'Changes saved') : L('Мероприятие опубликовано', 'Іс-шара жарияланды', 'Event published'),
          )
        )
          onDone()
      }}
    >
      <Field label={L('Название', 'Атауы', 'Title')} htmlFor="ev-title">
        <Input id="ev-title" required maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={L('Дата', 'Күні', 'Date')} htmlFor="ev-date">
          <Input id="ev-date" type="date" required min={isoDay(clockNow())} value={form.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label={L('Время', 'Уақыты', 'Time')} htmlFor="ev-time">
          <Input id="ev-time" type="time" required value={form.time} onChange={(e) => set({ time: e.target.value })} />
        </Field>
        <Field label={L('Место', 'Орны', 'Place')} htmlFor="ev-place">
          <Input id="ev-place" required maxLength={120} value={form.place} onChange={(e) => set({ place: e.target.value })} />
        </Field>
        <Field label={L('Тема', 'Бағыты', 'Topic')} htmlFor="ev-kind">
          <Select id="ev-kind" value={form.category} onChange={(e) => set({ category: e.target.value as CollegeEvent['category'] })}>
            {kinds.map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field
        label={L('Сколько мест', 'Қанша орын', 'Number of seats')}
        htmlFor="ev-seats"
        hint={L('Оставьте пустым, если прийти могут все', 'Барлығы келе алса, бос қалдырыңыз', 'Leave empty if everyone may come')}
      >
        <Input id="ev-seats" type="number" min={Math.max(1, event?.taken ?? 1)} max={2000} value={form.capacity} onChange={(e) => set({ capacity: e.target.value })} />
      </Field>
      <Field label={L('Описание (необязательно)', 'Сипаттама (міндетті емес)', 'Description (optional)')} htmlFor="ev-about">
        <Textarea id="ev-about" rows={4} maxLength={2000} value={form.about} onChange={(e) => set({ about: e.target.value })} />
      </Field>
      <Button type="submit" loading={busy}>
        {event ? L('Сохранить', 'Сақтау', 'Save') : L('Опубликовать', 'Жариялау', 'Publish')}
      </Button>
    </form>
  )
}
