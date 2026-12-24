import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { TicketRow, TicketStatus } from '@/core/db'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLabels } from '@/features/work/labels'
import { FULL_FORM, Loaded, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'

const STATUSES: TicketStatus[] = ['new', 'work', 'done', 'closed']

/** The facilities office sees every request, the others their own */
export default function TicketsPage() {
  const L = useL()
  const labels = useLabels()
  const { day } = useFormat()
  const { user } = useAuth()
  const facilities = user?.role === 'facilities'
  const state = useOp('tickets')
  const { act, busy } = useAct(state.reload)
  const [column, setColumn] = useState<TicketStatus>('new')
  const [adding, setAdding] = useState(false)
  const [assign, setAssign] = useState<TicketRow | null>(null)
  const [who, setWho] = useState('')
  const move = (t: TicketRow, status: TicketStatus) => act('moveTicket', { id: t.id, status }, L('Статус изменён', 'Мәртебе өзгерді', 'Status changed'))
  const card = (t: TicketRow) => (
    <Card key={t.id} className="p-4">
      <p className="wrap-anywhere text-[14px] font-semibold">{t.title}</p>
      <p className="mt-1 text-[13px] text-muted">{t.room} · {labels.category[t.category]}</p>
      {t.description && t.description !== t.title && <p className="mt-2 wrap-anywhere text-[13px]">{t.description}</p>}
      <p className="mt-2 text-[12.5px] text-muted">{t.authorName}, {day(t.createdAt)}{t.fromStudent && ` · ${L('от студента', 'студенттен', 'from a student')}`}</p>
      {t.assignee && <p className="mt-1 text-[12.5px]">{L('Делает: ', 'Орындаушы: ', 'Assigned to: ')}{t.assignee}</p>}
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {facilities && t.status === 'new' && <Button size="sm" onClick={() => { setAssign(t); setWho('') }}>{L('Взять в работу', 'Жұмысқа алу', 'Take it')}</Button>}
        {facilities && t.status === 'work' && <Button size="sm" loading={busy} onClick={() => move(t, 'done')}>{L('Сделано', 'Орындалды', 'Done')}</Button>}
        {facilities && t.status === 'work' && <Button size="sm" variant="ghost" onClick={() => { setAssign(t); setWho(t.assignee ?? '') }}>{L('Сменить исполнителя', 'Орындаушыны ауыстыру', 'Reassign')}</Button>}
        {t.authorId === user?.id && t.status === 'done' && <Button size="sm" loading={busy} onClick={() => move(t, 'closed')}>{L('Всё хорошо, закрыть', 'Бәрі жақсы, жабу', 'All good, close')}</Button>}
        {t.authorId === user?.id && t.status === 'done' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => move(t, 'work')}>{L('Не исправлено', 'Түзетілмеді', 'Not fixed')}</Button>}
      </div>
    </Card>
  )
  return (
    <Loaded state={state}>
      {(rows) => (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs className="lg:hidden" value={column} onChange={setColumn} items={STATUSES.map((s) => ({ value: s, label: labels.ticket[s][0], count: rows.filter((r) => r.status === s).length }))} />
            <Button size="sm" className="lg:ml-auto" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{L('Новая заявка', 'Жаңа өтінім', 'New request')}</Button>
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-4">
            {STATUSES.map((s) => (
              <section key={s} aria-label={labels.ticket[s][0]} className={cn('space-y-3', s !== column && 'hidden lg:block')}>
                <div className="hidden items-center gap-2 lg:flex"><Badge tone={labels.ticket[s][1]}>{labels.ticket[s][0]}</Badge><span className="tabular text-[13px] text-muted">{rows.filter((r) => r.status === s).length}</span></div>
                {rows.filter((r) => r.status === s).map(card)}
                {!rows.some((r) => r.status === s) && <p className="py-3 text-[13px] text-muted">{L('Пусто', 'Бос', 'Empty')}</p>}
              </section>
            ))}
          </div>
          {adding && <TicketForm onClose={() => setAdding(false)} onDone={state.reload} />}
          <Modal open={!!assign} onClose={() => setAssign(null)} size="sm" title={L('Кто сделает', 'Кім орындайды', 'Who does it')} description={assign?.title}>
            <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (assign && (await act('moveTicket', { id: assign.id, status: 'work', assignee: who }, L('Назначено', 'Тағайындалды', 'Assigned')))) setAssign(null) }}>
              <Field label={L('Исполнитель', 'Орындаушы', 'Assignee')} htmlFor="tk-who"><Input id="tk-who" required value={who} onChange={(e) => setWho(e.target.value)} /></Field>
              <Button type="submit" loading={busy}>{L('Назначить', 'Тағайындау', 'Assign')}</Button>
            </form>
          </Modal>
        </div>
      )}
    </Loaded>
  )
}
function TicketForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { act, busy } = useAct(onDone)
  const [f, setF] = useState<Pick<TicketRow, 'title' | 'category' | 'room' | 'description'>>({ title: '', category: 'repair', room: '', description: '' })
  return (
    <Modal open onClose={onClose} title={L('Новая заявка', 'Жаңа өтінім', 'New request')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('sendTicket', f, L('Заявка отправлена', 'Өтінім жіберілді', 'Request sent'))) onClose() }}>
        <Field label={L('Что нужно сделать', 'Не істеу керек', 'What has to be done')} htmlFor="tk-title"><Input id="tk-title" required minLength={3} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className={FULL_FORM}>
          <Field label={L('Вид', 'Түрі', 'Kind')} htmlFor="tk-cat"><Select id="tk-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as TicketRow['category'] })}>{Object.entries(labels.category).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          <Field label={L('Кабинет или место', 'Кабинет немесе орын', 'Room or place')} htmlFor="tk-room"><Input id="tk-room" required value={f.room} onChange={(e) => setF({ ...f, room: e.target.value })} /></Field>
        </div>
        <Field label={L('Подробности', 'Толығырақ', 'Details')} htmlFor="tk-more"><Textarea id="tk-more" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Button type="submit" className="w-full" loading={busy}>{L('Отправить', 'Жіберу', 'Send')}</Button>
      </form>
    </Modal>
  )
}
