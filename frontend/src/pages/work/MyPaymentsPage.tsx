import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/Feedback'
import { useAuth } from '@/features/auth/AuthProvider'
import { ChildPicker } from '@/features/work/ChildPicker'
import { useLabels } from '@/features/work/labels'
import { Loaded, Note, Row, Rows, Section, Stats, useFormat, useL, useOp } from '@/features/work/ui'

/** The student's own account, and a parent's view of a child's one */
export default function MyPaymentsPage() {
  const { user } = useAuth()
  const L = useL()
  const parent = user?.role === 'parent'
  const family = useOp('family', undefined, !parent)
  const [params] = useSearchParams()
  const [picked, setPicked] = useState(params.get('child') ?? '')
  if (!parent) return <Bill />
  return (
    <Loaded state={family}>
      {(list) => {
        const id = list.some((c) => c.studentId === picked) ? picked : list[0]?.studentId
        if (!id) return <EmptyState title={L('Сначала добавьте ребёнка', 'Алдымен баланы қосыңыз', 'Add your child first')} />
        return <div className="space-y-5"><ChildPicker list={list} value={id} onChange={setPicked} /><Bill key={id} studentId={id} /></div>
      }}
    </Loaded>
  )
}

function Bill({ studentId }: { studentId?: string }) {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  const state = useOp('payMine', { studentId })
  const [talon,setTalon]=useState<string|null>(null)
  return (
    <Loaded state={state}>
      {({ account, charges, payments }) => (
        <div className="space-y-8">
          <Stats items={[
            [L('К оплате', 'Төлеуге', 'To pay'), account.debt ? money(account.debt) : L('Нет долга', 'Қарыз жоқ', 'Nothing'), account.dueDate && L(`до ${day(account.dueDate)}`, `${day(account.dueDate)} дейін`, `by ${day(account.dueDate)}`), account.status === 'overdue' ? 'error' : undefined],
            [L('Оплачено', 'Төленді', 'Paid'), money(account.paid)],
          ]} />
          <Note>{L('Портал показывает начисления и принятые оплаты. Оплатить можно в бухгалтерии колледжа.', 'Портал есептеулер мен қабылданған төлемдерді көрсетеді. Төлемді колледж бухгалтериясында жасауға болады.', 'The portal shows charges and recorded payments. You pay at the college accounting office.')}</Note>
          <Section title={L('Виды оплаты','Төлем түрлері','Payment categories')}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(['tuition','dorm','meals','other'] as const).map(kind=>{
              const mine=charges.filter(c=>!c.cancelledAt&&c.kind===kind),left=mine.reduce((n,c)=>n+c.left,0)
              return <div key={kind} className="rounded-xl border border-line p-4"><p className="font-semibold text-sm">{labels.charge[kind]}</p><p className="mt-2 text-lg font-semibold">{money(left)}</p><p className="text-xs text-muted">{mine.length?L('К оплате','Төлеуге','To pay'):L('Нет начислений','Есептеу жоқ','No charges')}</p></div>
            })}</div>
          </Section>
          <Section title={L('Питание · электронный талон','Тамақтану · электрондық талон','Meals · electronic voucher')}>
            <div className="space-y-2">{charges.filter(c=>c.kind==='meals'&&!c.cancelledAt).map(c=>{
              const active=c.left===0&&c.paid>0&&payments.some(p=>p.chargeId===c.id&&!p.refundedAt)
              return <Row key={c.id} title={c.title} meta={active?L('Оплата подтверждена','Төлем расталды','Payment confirmed'):L('Ожидает полной оплаты','Толық төлем күтіледі','Awaiting full payment')}><Button size="sm" variant="outline" disabled={!active} onClick={()=>setTalon(c.id)}>{L('Показать талон','Талонды көрсету','Show voucher')}</Button></Row>
            })}{!charges.some(c=>c.kind==='meals'&&!c.cancelledAt)&&<p className="text-muted text-sm">{L('Начислений за питание нет','Тамақтану үшін есептеу жоқ','No meal charges')}</p>}</div>
            <Note>{L('Это подтверждение записи об оплате, не пропуск в столовую. Бумажный талон пока сохраняется.','Бұл төлем жазбасының растауы, асханаға рұқсат емес. Қағаз талон әзірше сақталады.','This confirms a recorded payment, not cafeteria access. Keep the paper voucher for now.')}</Note>
            <Modal open={!!talon} onClose={()=>setTalon(null)} title={L('Подтверждение оплаты питания','Тамақтану төлемін растау','Meal payment confirmation')}>
              {charges.filter(c=>c.id===talon&&c.kind==='meals'&&!c.cancelledAt&&c.left===0&&c.paid>0).map(c=>{
                const receipts=payments.filter(p=>p.chargeId===c.id&&!p.refundedAt)
                return <div key={c.id} className="space-y-3"><Badge tone="success">{L('Оплачено','Төленді','Paid')}</Badge><p className="text-xl font-semibold">{account.fullName}</p><p>{account.groupName} · {c.title}</p><p className="font-semibold">{money(c.paid)}</p>{receipts.map(p=><p key={p.id} className="text-sm text-muted">№{p.receiptNo} · {day(p.paidOn)} · {money(p.amount)}</p>)}<p className="text-xs text-muted">{L('Не является официальным талоном для прохода.','Асханаға өтуге арналған ресми талон емес.','Not an official entry pass.')}</p></div>
              })}
            </Modal>
          </Section>
          <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
            <Section title={L('Начисления', 'Есептеулер', 'Charges')}>
              {!charges.length && <p className="py-3 text-[15px] text-muted">{L('Начислений нет', 'Есептеулер жоқ', 'No charges')}</p>}
              <Rows>
                {charges.filter((c) => !c.cancelledAt).map((c) => (
                  <Row key={c.id} title={c.title} meta={L(`${money(c.amount)}, оплатить до ${day(c.dueDate)}`, `${money(c.amount)}, ${day(c.dueDate)} дейін төлеу`, `${money(c.amount)}, pay by ${day(c.dueDate)}`)}>
                    <Badge tone={c.left ? (c.overdueDays ? 'error' : 'primary') : 'success'}>{c.left ? L(`осталось ${money(c.left)}`, `${money(c.left)} қалды`, `${money(c.left)} left`) : labels.pay.paid[0]}</Badge>
                  </Row>
                ))}
              </Rows>
            </Section>
            <Section title={L('История оплат', 'Төлем тарихы', 'Payment history')}>
              {!payments.length && <p className="py-3 text-[15px] text-muted">{L('Оплат ещё нет', 'Төлемдер әлі жоқ', 'No payments yet')}</p>}
              <Rows>
                {payments.map((p) => (
                  <Row key={p.id} title={money(p.amount)} meta={[day(p.paidOn), labels.method[p.method], L(`квитанция №${p.receiptNo}`, `түбіртек №${p.receiptNo}`, `receipt No. ${p.receiptNo}`)].join(' · ')}>
                    {p.refundedAt && <Badge tone="warning">{L('Возвращено', 'Қайтарылды', 'Refunded')}</Badge>}
                  </Row>
                ))}
              </Rows>
            </Section>
          </div>
        </div>
      )}
    </Loaded>
  )
}
