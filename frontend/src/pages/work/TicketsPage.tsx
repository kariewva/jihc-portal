import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { TicketRow, TicketStatus } from '@/core/db'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLabels } from '@/features/work/labels'
import { Actions, FULL_FORM, Loaded, Section, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'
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
  const [adding, setAdding] = useState(false)
  const [assign, setAssign] = useState<TicketRow | null>(null)
  const [who, setWho] = useState('')
  const move = (t: TicketRow, status: TicketStatus) => act('moveTicket', { id: t.id, status }, L('Статус изменён', 'Мәртебе өзгерді', 'Status changed'))
  const line = (t: TicketRow) => (
    <tr key={t.id}>
      <td className="align-top! sm:w-[36%]"><p className="wrap-anywhere font-medium">{t.title}</p>{t.description && t.description !== t.title && <p className="mt-0.5 wrap-anywhere text-[14px] text-muted">{t.description}</p>}</td>
      <td className="align-top! sm:w-[14%]">{t.room}<p className="text-[14px] text-muted">{labels.category[t.category]}</p></td>
      <td className="align-top! sm:w-[17%]">{t.authorName}<p className="text-[14px] text-muted">{day(t.createdAt)}{t.fromStudent && `, ${L('от студента', 'студенттен', 'from a student')}`}</p></td>
      <td className={cn('align-top! sm:w-[14%]', !t.assignee && 'text-muted max-sm:hidden!')}>{t.assignee ?? L('не назначен', 'тағайындалмаған', 'nobody yet')}</td>
      <Actions>
        {facilities && t.status === 'new' && <Button size="sm" onClick={() => { setAssign(t); setWho('') }}>{L('Взять в работу', 'Жұмысқа алу', 'Take it')}</Button>}
        {facilities && t.status === 'work' && <Button size="sm" loading={busy} onClick={() => move(t, 'done')}>{L('Сделано', 'Орындалды', 'Done')}</Button>}
        {facilities && t.status === 'work' && <Button size="sm" variant="ghost" onClick={() => { setAssign(t); setWho(t.assignee ?? '') }}>{L('Сменить исполнителя', 'Орындаушыны ауыстыру', 'Reassign')}</Button>}
        {t.authorId === user?.id && t.status === 'done' && <Button size="sm" loading={busy} onClick={() => move(t, 'closed')}>{L('Всё хорошо, закрыть', 'Бәрі жақсы, жабу', 'All good, close')}</Button>}
        {t.authorId === user?.id && t.status === 'done' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => move(t, 'work')}>{L('Не исправлено', 'Түзетілмеді', 'Not fixed')}</Button>}
      </Actions>
    </tr>
  )
  return (
    <Loaded state={state}>
      {(rows) => (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px] text-muted">{(facilities || ['director','admin'].includes(user?.role ?? '')) ? L('Заявки всего колледжа', 'Бүкіл колледждің өтінімдері', 'Requests from the whole college') : L('Ваши заявки: сломалось, не работает, не хватает', 'Сіздің өтінімдеріңіз: сынды, істемейді, жетіспейді', 'Your requests: broken, not working, missing')}</p>
            <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{L('Новая заявка', 'Жаңа өтінім', 'New request')}</Button>
          </div>
          {!rows.length && <p className="py-3 text-[15px]">{L('Заявок пока нет', 'Өтінімдер әзірге жоқ', 'No requests yet')}</p>}
          {STATUSES.map((s) => {
            const list = rows.filter((r) => r.status === s)
            return list.length > 0 && (
              <Section key={s} title={<>{labels.ticket[s][0]} <span className="tabular font-normal text-muted">{list.length}</span></>}>
                <Table stack head={[L('Что сделать', 'Не істеу керек', 'What to do'), L('Где', 'Қайда', 'Where'), L('Кто просит', 'Кім сұрайды', 'Asked by'), L('Кто делает', 'Кім орындайды', 'Assigned to'), '']}>{list.map(line)}</Table>
              </Section>
            )
          })}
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

