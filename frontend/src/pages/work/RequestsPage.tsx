import { useState } from 'react'
import { Copy, Plus } from 'lucide-react'
import type { AppealRow } from '@/core/db'
import { isoDay, plusDays } from '@/core/kit'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ExcuseForm, useExcuseStatus } from '@/features/work/ExcuseForm'
import { useLabels } from '@/features/work/labels'
import { FULL_FORM, Loaded, Row, Rows, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { clockNow } from '@/utils/clock'
import { LeaveBadge } from './FamilyPage'

/** What a student asks for: a leave, an excuse, help from the curator, a code for a parent */
export default function RequestsPage() {
  const L = useL()
  const labels = useLabels()
  const excuse = useExcuseStatus()
  const { day } = useFormat()
  const leaves = useOp('leaves', {})
  const excuses = useOp('excuses', {})
  const appeals = useOp('appeals')
  const [form, setForm] = useState<'leave' | 'excuse' | 'appeal' | null>(null)
  const topic: Record<AppealRow['topic'], string> = { repair: L('Поломка', 'Ақау', 'Repair'), study: L('Учёба', 'Оқу', 'Study'), other: L('Другое', 'Басқа', 'Other'), dorm: L('Общежитие · тьютору', 'Жатақхана · тьюторға', 'Dormitory · tutor') }
  const state: Record<AppealRow['status'], [string, Tone]> = {
    new: [L('Ждёт ответа', 'Жауап күтуде', 'Awaiting reply'), 'primary'], answered: [L('Есть ответ', 'Жауап бар', 'Answered'), 'success'], forwarded: [L('В хозчасти', 'Шаруашылық бөлімінде', 'With facilities'), 'warning'], closed: [L('Решено', 'Шешілді', 'Solved'), 'neutral'],
  }
  const add = (kind: NonNullable<typeof form>, label: string) => <Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setForm(kind)}>{label}</Button>
  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
      <Section title={L('Обращения', 'Өтініштер', 'Requests')} hint={L('Учебные вопросы — куратору, по общежитию — тьютору.', 'Оқу сұрақтары — кураторға, жатақхана бойынша — тьюторға.', 'Academic questions go to the curator; dormitory questions go to the tutor.')} action={add('appeal', L('Написать', 'Жазу', 'Write'))}>
        <Loaded state={appeals} empty={L('Обращений ещё нет', 'Өтініштер әлі жоқ', 'No requests yet')}>
          {(rows) => (
            <Rows>
              {rows.map((a) => (
                <Row key={a.id} title={a.body} meta={<>{[topic[a.topic], a.room, day(a.createdAt)].filter(Boolean).join(' · ')}{a.ticketStatus && ` · ${labels.ticket[a.ticketStatus][0]}`}{a.answer && <span className="mt-1.5 block text-ink">{L('Ответ: ', 'Жауап: ', 'Answer: ')}{a.answer}</span>}</>}>
                  <Badge tone={state[a.status][1]}>{state[a.status][0]}</Badge>
                </Row>
              ))}
            </Rows>
          )}
        </Loaded>
      </Section>
      <Section title={L('Отпуск домой', 'Үйге демалыс', 'Going home')} hint={L('Для тех, кто живёт в общежитии. Сначала отвечает родитель, потом воспитатель.', 'Жатақханада тұратындарға. Алдымен ата-ана, кейін тәрбиеші жауап береді.', 'For dormitory residents. A parent answers first, then the tutor.')} action={add('leave', L('Попросить', 'Сұрау', 'Ask'))}>
        <Loaded state={leaves} empty={L('Запросов ещё нет', 'Сұраулар әлі жоқ', 'No requests yet')}>
          {(rows) => <Rows>{rows.map((l) => <Row key={l.id} title={`${day(l.from)} – ${day(l.to)}`} meta={l.reason}><LeaveBadge leave={l} /></Row>)}</Rows>}
        </Loaded>
      </Section>
      <Section title={L('Причины пропусков', 'Сабақ босату себептері', 'Reasons for absences')} action={add('excuse', L('Приложить справку', 'Анықтама тіркеу', 'Attach a note'))}>
        <Loaded state={excuses} empty={L('Вы ещё ничего не отправляли', 'Әлі ештеңе жібермедіңіз', 'Nothing sent yet')}>
          {(rows) => <Rows>{rows.map((e) => <Row key={e.id} title={e.reason} meta={e.from === e.to ? day(e.from) : `${day(e.from)} – ${day(e.to)}`}><Badge tone={excuse[e.status][1]}>{excuse[e.status][0]}</Badge></Row>)}</Rows>}
        </Loaded>
      </Section>
      <ParentCode />
      {form === 'excuse' && <ExcuseForm onClose={() => setForm(null)} onDone={excuses.reload} />}
      {form === 'leave' && <LeaveForm onClose={() => setForm(null)} onDone={leaves.reload} />}
      {form === 'appeal' && <AppealForm topics={topic} onClose={() => setForm(null)} onDone={appeals.reload} />}
    </div>
  )
}

function ParentCode() {
  const L = useL()
  const { act, busy } = useAct()
  const [code, setCode] = useState('')
  return (
    <Section title={L('Код для родителя', 'Ата-анаға арналған код', 'Code for a parent')} hint={L('Родитель увидит оценки, пропуски и оплату. Код одноразовый, действует три дня.', 'Ата-ана бағаларды, қатысуды және төлемді көреді. Код бір реттік, үш күн жарамды.', 'A parent will see grades, absences and payments. The code works once, for three days.')}>
      {code ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <b className="tabular text-[22px] tracking-[0.12em]">{code}</b>
          <Button size="sm" variant="ghost" icon={<Copy className="size-4" />} onClick={() => navigator.clipboard?.writeText(code)}>{L('Копировать', 'Көшіру', 'Copy')}</Button>
        </div>
      ) : <Button className="mt-3" size="sm" variant="outline" loading={busy} onClick={async () => { const r = await act('parentCode', undefined); if (r) setCode(r.code) }}>{L('Создать код', 'Код жасау', 'Make a code')}</Button>}
    </Section>
  )
}

function LeaveForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const now = isoDay(clockNow())
  const [from, setFrom] = useState(plusDays(now, 1))
  const [to, setTo] = useState(plusDays(now, 3))
  const [reason, setReason] = useState('')
  return (
    <Modal open onClose={onClose} title={L('Отпуск домой', 'Үйге демалыс', 'Going home')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('askLeave', { from, to, reason }, L('Запрос отправлен родителю', 'Сұрау ата-анаға жіберілді', 'Sent to your parent'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Уезжаю', 'Кетемін', 'Leaving')} htmlFor="lv-from"><Input id="lv-from" type="date" required min={now} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={L('Вернусь', 'Ораламын', 'Back on')} htmlFor="lv-to"><Input id="lv-to" type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <Field label={L('Причина', 'Себебі', 'Reason')} htmlFor="lv-why"><Input id="lv-why" required value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Button type="submit" className="w-full" loading={busy}>{L('Отправить', 'Жіберу', 'Send')}</Button>
      </form>
    </Modal>
  )
}

function AppealForm({ topics, onClose, onDone }: { topics: Record<AppealRow['topic'], string>; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const [topic, setTopic] = useState<AppealRow['topic']>('repair')
  const [room, setRoom] = useState('')
  const [body, setBody] = useState('')
  return (
    <Modal open onClose={onClose} title={L('Новое обращение', 'Жаңа өтініш', 'New request')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('sendAppeal', { topic, room, body }, topic === 'dorm' ? L('Отправлено тьютору', 'Тьюторға жіберілді', 'Sent to the tutor') : L('Отправлено куратору', 'Кураторға жіберілді', 'Sent to the curator'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('О чём', 'Не туралы', 'About')} htmlFor="ap-topic"><Select id="ap-topic" value={topic} onChange={(e) => setTopic(e.target.value as AppealRow['topic'])}>{Object.entries(topics).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
          {(topic === 'repair' || topic === 'dorm') && <Field label={L('Кабинет или место', 'Кабинет немесе орын', 'Room or place')} htmlFor="ap-room"><Input id="ap-room" value={room} onChange={(e) => setRoom(e.target.value)} /></Field>}
        </div>
        <Field label={L('Что случилось', 'Не болды', 'What happened')} htmlFor="ap-body"><Textarea id="ap-body" required minLength={5} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <Button type="submit" className="w-full" loading={busy}>{L('Отправить', 'Жіберу', 'Send')}</Button>
      </form>
    </Modal>
  )
}
