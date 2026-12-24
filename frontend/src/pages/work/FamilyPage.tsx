import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Plus } from 'lucide-react'
import type { OpResult } from '@/core/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ChildPicker } from '@/features/work/ChildPicker'
import { ExcuseForm, useExcuseStatus } from '@/features/work/ExcuseForm'
import { useLabels } from '@/features/work/labels'
import { FULL_FORM, Loaded, Row, Rows, Section, Stats, useAct, useFormat, useL, useOp } from '@/features/work/ui'

export default function FamilyPage() {
  const L = useL()
  const family = useOp('family')
  const [picked, setPicked] = useState('')
  const [adding, setAdding] = useState(false)
  const add = <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{L('Добавить ребёнка', 'Баланы қосу', 'Add a child')}</Button>
  return (
    <>
      <Loaded state={family}>
        {(list) => {
          const child = list.find((c) => c.studentId === picked) ?? list[0]
          if (!child) return <EmptyState title={L('Ребёнок ещё не добавлен', 'Бала әлі қосылмаған', 'No child yet')} text={L('Попросите код у ребёнка: он есть в его портале, в разделе «Обращения и заявления».', 'Кодты балаңыздан сұраңыз: ол оның порталында, «Өтініштер» бөлімінде.', 'Ask your child for the code: it is in their portal, under Requests.')} action={add} />
          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>{list.length > 1 ? <ChildPicker list={list} value={child.studentId} onChange={setPicked} /> : <h2 className="text-[20px] font-semibold">{child.fullName}</h2>}</div>
                {add}
              </div>
              <Child key={child.studentId} child={child} />
            </div>
          )
        }}
      </Loaded>
      {adding && <LinkForm onClose={() => setAdding(false)} onDone={family.reload} />}
    </>
  )
}

function Child({ child }: { child: OpResult<'family'>[number] }) {
  const L = useL()
  const labels = useLabels()
  const excuse = useExcuseStatus()
  const { money, day } = useFormat()
  const leaves = useOp('leaves', { studentId: child.studentId })
  const excuses = useOp('excuses', { studentId: child.studentId })
  const { act, busy } = useAct(leaves.reload)
  const [form, setForm] = useState(false)
  return (
    <>
      <Stats items={[
        [L('Средний балл', 'Орташа балл', 'Average'), child.average || '—', child.groupName],
        [L('Посещаемость', 'Қатысу', 'Attendance'), `${child.attendanceRate}%`],
        [L('К оплате', 'Төлеуге', 'To pay'), child.debt ? money(child.debt) : L('Нет долга', 'Қарыз жоқ', 'Nothing'), child.dueDate && L(`до ${day(child.dueDate)}`, `${day(child.dueDate)} дейін`, `by ${day(child.dueDate)}`), child.payStatus === 'overdue' ? 'error' : undefined],
        [L('Общежитие', 'Жатақхана', 'Dormitory'), child.dormRoom ? L(`Комната ${child.dormRoom}`, `${child.dormRoom} бөлме`, `Room ${child.dormRoom}`) : L('Не живёт', 'Тұрмайды', 'Not a resident')],
      ]} />
      <div className="grid gap-5 lg:grid-cols-2">
        {child.dormRoom && (
          <Section title={L('Отпуск домой', 'Үйге демалыс', 'Going home')} hint={L('Воспитатель отпустит только с вашего согласия', 'Тәрбиеші тек сіздің келісіміңізбен жібереді', 'The tutor lets your child go only if you agree')}>
            <Loaded state={leaves} empty={L('Запросов нет', 'Сұраулар жоқ', 'No requests')}>
              {(rows) => (
                <Rows>
                  {rows.map((l) => (
                    <Row key={l.id} title={`${day(l.from)} – ${day(l.to)}`} meta={l.reason}>
                      {l.consent === 'pending' && l.decision === 'pending' ? (
                        <>
                          <Button size="sm" loading={busy} onClick={() => act('consentLeave', { id: l.id, ok: true }, L('Согласие отправлено', 'Келісім жіберілді', 'Consent sent'))}>{L('Разрешаю', 'Рұқсат беремін', 'Agree')}</Button>
                          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('consentLeave', { id: l.id, ok: false }, L('Отказ отправлен', 'Бас тарту жіберілді', 'Refusal sent'))}>{L('Не разрешаю', 'Рұқсат бермеймін', 'Refuse')}</Button>
                        </>
                      ) : <LeaveBadge leave={l} />}
                    </Row>
                  ))}
                </Rows>
              )}
            </Loaded>
          </Section>
        )}
        <Section title={L('Пропуски', 'Сабақ босату', 'Absences')} hint={L('Сообщите причину, куратор её рассмотрит', 'Себебін хабарлаңыз, куратор қарайды', 'Tell the reason, the curator will look at it')} action={<Button size="sm" variant="secondary" onClick={() => setForm(true)}>{L('Сообщить причину', 'Себебін хабарлау', 'Give a reason')}</Button>}>
          <Loaded state={excuses} empty={L('Вы ещё ничего не сообщали', 'Әлі ештеңе хабарламадыңыз', 'Nothing sent yet')}>
            {(rows) => <Rows>{rows.map((e) => <Row key={e.id} title={e.reason} meta={e.from === e.to ? day(e.from) : `${day(e.from)} – ${day(e.to)}`}><Badge tone={excuse[e.status][1]}>{excuse[e.status][0]}</Badge></Row>)}</Rows>}
          </Loaded>
        </Section>
        <Section title={L('Документы и оплата', 'Құжаттар және төлем', 'Documents and payment')}>
          <Rows>
            <Row title={L('Оплата', 'Төлем', 'Payments')} meta={labels.pay[child.payStatus][0]}><Link className="text-[14px] font-medium text-primary hover:text-deep" to={`/app/payments?child=${child.studentId}`}>{L('Открыть', 'Ашу', 'Open')}</Link></Row>
            <Row title={L('Справки', 'Анықтамалар', 'Certificates')} meta={L('Об обучении, выписка оценок, для военкомата', 'Оқу туралы, бағалар көшірмесі, әскери комиссариатқа', 'Study, transcript, military office')}><Link className="inline-flex items-center gap-1.5 text-[14px] font-medium text-primary hover:text-deep" to={`/app/certificates?child=${child.studentId}`}><FileText className="size-4" />{L('Заказать', 'Тапсырыс беру', 'Order')}</Link></Row>
          </Rows>
        </Section>
      </div>
      {form && <ExcuseForm studentId={child.studentId} onClose={() => setForm(false)} onDone={excuses.reload} />}
    </>
  )
}

export function LeaveBadge({ leave: l }: { leave: Pick<OpResult<'leaves'>[number], 'consent' | 'decision' | 'returnedAt'> }) {
  const L = useL()
  if (l.returnedAt) return <Badge>{L('Вернулся', 'Оралды', 'Returned')}</Badge>
  if (l.decision === 'yes') return <Badge tone="success">{L('Отпущен домой', 'Үйге жіберілді', 'Allowed to go')}</Badge>
  if (l.decision === 'no') return <Badge tone="error">{L('Воспитатель отказал', 'Тәрбиеші бас тартты', 'Refused by the tutor')}</Badge>
  if (l.consent === 'no') return <Badge tone="error">{L('Родитель не разрешил', 'Ата-ана рұқсат бермеді', 'Refused by the parent')}</Badge>
  if (l.consent === 'yes') return <Badge tone="primary">{L('Ждёт воспитателя', 'Тәрбиешіні күтуде', 'Waiting for the tutor')}</Badge>
  return <Badge tone="warning">{L('Ждёт родителя', 'Ата-ананы күтуде', 'Waiting for the parent')}</Badge>
}

function LinkForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const [code, setCode] = useState('')
  const [relation, setRelation] = useState('mother')
  return (
    <Modal open onClose={onClose} size="sm" title={L('Добавить ребёнка', 'Баланы қосу', 'Add a child')} description={L('Код ребёнок создаёт в своём портале. Он действует три дня.', 'Кодты бала өз порталында жасайды. Ол үш күн жарамды.', 'Your child makes the code in their portal. It works for three days.')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('linkChild', { code, relation }, L('Ребёнок добавлен', 'Бала қосылды', 'Child added'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Код', 'Код', 'Code')} htmlFor="fam-code" hint={import.meta.env.VITE_USE_MOCKS === 'false' ? undefined : L('В демо: JIHC2026', 'Демода: JIHC2026', 'In the demo: JIHC2026')}><Input id="fam-code" required autoComplete="off" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></Field>
          <Field label={L('Кем приходитесь', 'Туыстығы', 'Relation')} htmlFor="fam-rel">
            <Select id="fam-rel" value={relation} onChange={(e) => setRelation(e.target.value)}>
              <option value="mother">{L('Мать', 'Анасы', 'Mother')}</option><option value="father">{L('Отец', 'Әкесі', 'Father')}</option><option value="guardian">{L('Опекун', 'Қамқоршысы', 'Guardian')}</option>
            </Select>
          </Field>
        </div>
        <Button type="submit" className="w-full" loading={busy}>{L('Добавить', 'Қосу', 'Add')}</Button>
      </form>
    </Modal>
  )
}
