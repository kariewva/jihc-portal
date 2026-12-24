import { useMemo, useState } from 'react'
import { BellRing, Download, FileUp, Plus, Search } from 'lucide-react'
import { CHARGE_KINDS, PAY_METHODS, type AccountRow, type ChargeView } from '@/core/ops/payments'
import type { ChargeKind, PaymentRow, PayMethod } from '@/core/db'
import { isoDay, plusDays } from '@/core/kit'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { useAuth } from '@/features/auth/AuthProvider'
import { useLabels } from '@/features/work/labels'
import { FULL_FORM, Loaded, Note, Row, Rows, Section, SheetPick, Stats, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { clockNow } from '@/utils/clock'
import { downloadCsv, readSheet, sheetDate, sheetMoney } from '@/utils/sheet'

const PAGE = 50
type Tab = 'accounts' | 'journal' | 'summary'

export default function PaymentsPage() {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  const { user } = useAuth()
  const canEdit = user?.role === 'accountant'
  const [tab, setTab] = useState<Tab>('accounts')
  const overview = useOp('payOverview')
  const accounts = useOp('payList')
  const journal = useOp('payJournal')
  const refresh = [overview.reload, accounts.reload, journal.reload]
  const { act, busy } = useAct(...refresh)
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState<'charge' | 'import' | null>(null)

  return (
    <div className="space-y-5">
      <Loaded state={overview}>
        {(o) => (
          <Stats
            items={[
              [L('Поступило в этом месяце', 'Осы айда түсті', 'Received this month'), money(o.receivedMonth)],
              [L('Общий долг', 'Жалпы қарыз', 'Total due'), money(o.debt)],
              [L('Должники', 'Қарызы барлар', 'Students who owe'), o.debtors, L(`из них просрочили: ${o.overdue}`, `мерзімі өткені: ${o.overdue}`, `overdue: ${o.overdue}`), o.overdue ? 'error' : undefined],
              [L('Рассчитались полностью', 'Толық төлегендер', 'Fully settled'), o.settled, o.lastImport ? L(`Последний файл: ${day(o.lastImport.at)}`, `Соңғы файл: ${day(o.lastImport.at)}`, `Last file: ${day(o.lastImport.at)}`) : undefined],
            ]}
          />
        )}
      </Loaded>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} items={[
          { value: 'accounts', label: L('Студенты', 'Студенттер', 'Students') },
          { value: 'journal', label: L('Журнал оплат', 'Төлем журналы', 'Payment log') },
          { value: 'summary', label: L('По группам', 'Топтар бойынша', 'By group') },
        ]} />
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" loading={busy} icon={<BellRing className="size-4" />} onClick={async () => { await act('payRemind', undefined, L('Напоминания отправлены', 'Ескертулер жіберілді', 'Reminders sent')) }}>
              {L('Напомнить', 'Ескерту', 'Remind')}
            </Button>
            <Button size="sm" variant="outline" icon={<FileUp className="size-4" />} onClick={() => setForm('import')}>{L('Загрузить файл', 'Файл жүктеу', 'Load a file')}</Button>
            <Button size="sm" icon={<Plus className="size-4" />} onClick={() => setForm('charge')}>{L('Начислить', 'Есептеу', 'Add a charge')}</Button>
          </div>
        )}
      </div>
      {tab === 'accounts' && <Loaded state={accounts}>{(rows) => <Accounts rows={rows} onOpen={setOpen} />}</Loaded>}
      {tab === 'journal' && <Loaded state={journal}>{(rows) => <Journal rows={rows} onOpen={setOpen} />}</Loaded>}
      {tab === 'summary' && (
        <Loaded state={overview}>
          {(o) => (
            <div className="grid gap-5 lg:grid-cols-2">
              <Section title={L('Долг по группам', 'Топтар бойынша қарыз', 'Due by group')}>
                <Rows>{o.groups.map((g) => <Row key={g.group} title={g.group} meta={L(`${g.debtors} чел.`, `${g.debtors} адам`, `${g.debtors} students`)}><b className="tabular text-[14px]">{money(g.debt)}</b></Row>)}</Rows>
              </Section>
              <Section title={L('Начислено и осталось', 'Есептелді және қалды', 'Charged and left')}>
                <Rows>{o.kinds.map((k) => <Row key={k.kind} title={labels.charge[k.kind]} meta={L(`начислено ${money(k.charged)}`, `есептелді ${money(k.charged)}`, `charged ${money(k.charged)}`)}><b className="tabular text-[14px]">{money(k.left)}</b></Row>)}</Rows>
              </Section>
            </div>
          )}
        </Loaded>
      )}
      {open && <Account id={open} canEdit={canEdit} onClose={() => setOpen(null)} onChange={() => refresh.forEach((f) => f())} />}
      {form === 'charge' && accounts.data && <ChargeForm rows={accounts.data} onClose={() => setForm(null)} onDone={() => refresh.forEach((f) => f())} />}
      {form === 'import' && <ImportForm onClose={() => setForm(null)} onDone={() => refresh.forEach((f) => f())} />}
    </div>
  )
}

function useFilter(rows: AccountRow[]) {
  const [f, setF] = useState({ q: '', group: '', funding: '', dorm: '', status: '' })
  const groups = useMemo(() => [...new Set(rows.map((r) => r.groupName))].sort(), [rows])
  const q = f.q.trim().toLowerCase()
  const shown = rows.filter((r) =>
    (!q || r.fullName.toLowerCase().includes(q) || r.contractNo?.toLowerCase().includes(q)) && (!f.group || r.groupName === f.group) && (!f.funding || r.funding === f.funding) &&
    (!f.dorm || String(r.dorm) === f.dorm) && (!f.status || r.status === f.status))
  return { f, set: (p: Partial<typeof f>) => setF({ ...f, ...p }), groups, shown }
}
function Filters({ filter }: { filter: ReturnType<typeof useFilter> }) {
  const L = useL()
  const labels = useLabels()
  const { f, set, groups } = filter
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      <Input icon={<Search />} value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label={L('Поиск', 'Іздеу', 'Search')} placeholder={L('ФИО или договор', 'Аты-жөні немесе шарт', 'Name or contract')} />
      <Select value={f.group} onChange={(e) => set({ group: e.target.value })} aria-label={L('Группа', 'Топ', 'Group')}>
        <option value="">{L('Все группы', 'Барлық топтар', 'All groups')}</option>
        {groups.map((g) => <option key={g}>{g}</option>)}
      </Select>
      <Select value={f.funding} onChange={(e) => set({ funding: e.target.value })} aria-label={L('Форма оплаты', 'Төлем түрі', 'Funding')}>
        <option value="">{L('Платно и грант', 'Ақылы және грант', 'Paying and grant')}</option>
        <option value="paid">{labels.funding.paid}</option>
        <option value="grant">{labels.funding.grant}</option>
      </Select>
      <Select value={f.dorm} onChange={(e) => set({ dorm: e.target.value })} aria-label={L('Общежитие', 'Жатақхана', 'Dormitory')}>
        <option value="">{L('Живут везде', 'Тұратын жері: бәрі', 'Any residence')}</option>
        <option value="true">{L('В общежитии', 'Жатақханада', 'In the dormitory')}</option>
        <option value="false">{L('Не в общежитии', 'Жатақханадан тыс', 'Not in the dormitory')}</option>
      </Select>
      <Select value={f.status} onChange={(e) => set({ status: e.target.value })} aria-label={L('Статус', 'Мәртебе', 'Status')}>
        <option value="">{L('Любой статус', 'Кез келген мәртебе', 'Any status')}</option>
        {(['overdue', 'due', 'paid'] as const).map((s) => <option key={s} value={s}>{labels.pay[s][0]}</option>)}
      </Select>
    </div>
  )
}

function Accounts({ rows, onOpen }: { rows: AccountRow[]; onOpen: (id: string) => void }) {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  const filter = useFilter(rows)
  const [limit, setLimit] = useState(PAGE)
  const { act } = useAct()
  const { shown } = filter
  const save = async () => {
    if (!(await act('logExport', { dataset: 'accounts', rows: shown.length }))) return
    downloadCsv('payments.csv', [
      [L('Студент', 'Студент', 'Student'), L('Группа', 'Топ', 'Group'), L('Договор', 'Шарт', 'Contract'), L('Начислено', 'Есептелді', 'Charged'), L('Оплачено', 'Төленді', 'Paid'), L('Долг', 'Қарыз', 'Due'), L('Срок', 'Мерзімі', 'Due date')],
      ...shown.map((r) => [r.fullName, r.groupName, r.contractNo ?? '', r.charged, r.paid, r.debt, r.dueDate ?? '']),
    ])
  }
  return (
    <Section title={L(`Студенты: ${shown.length}`, `Студенттер: ${shown.length}`, `Students: ${shown.length}`)} action={<Button size="sm" variant="ghost" icon={<Download className="size-4" />} onClick={save}>{L('Скачать для Excel', 'Excel үшін жүктеу', 'Download for Excel')}</Button>}>
      <div className="mb-4"><Filters filter={filter} /></div>
      <Table min={720} head={[L('Студент', 'Студент', 'Student'), L('Группа', 'Топ', 'Group'), L('Оплачено', 'Төленді', 'Paid'), L('Долг', 'Қарыз', 'Due'), L('Срок', 'Мерзімі', 'Due date'), L('Статус', 'Мәртебе', 'Status')]}>
        {shown.slice(0, limit).map((r) => (
          <tr key={r.studentId}>
            <td><button className="text-left font-medium hover:text-primary" onClick={() => onOpen(r.studentId)}>{r.fullName}</button><p className="text-[12.5px] text-muted">{r.contractNo ?? labels.funding.grant}</p></td>
            <td>{r.groupName}</td>
            <td className="tabular">{money(r.paid)}</td>
            <td className="tabular font-semibold">{r.debt ? money(r.debt) : '—'}</td>
            <td>{day(r.dueDate)}</td>
            <td><Badge tone={labels.pay[r.status][1]}>{labels.pay[r.status][0]}</Badge></td>
          </tr>
        ))}
      </Table>
      {shown.length > limit && <Button className="mt-3" size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE)}>{L('Показать ещё', 'Тағы көрсету', 'Show more')}</Button>}
    </Section>
  )
}

type JournalRow = PaymentRow & { fullName: string; groupName: string; title: string; kind: ChargeKind }
function Journal({ rows, onOpen }: { rows: JournalRow[]; onOpen: (id: string) => void }) {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  const [kind, setKind] = useState('')
  const [method, setMethod] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const shown = rows.filter((r) => (!kind || r.kind === kind) && (!method || r.method === method) && (!from || r.paidOn >= from) && (!to || r.paidOn <= to))
  const total = shown.filter((r) => !r.refundedAt).reduce((a, r) => a + r.amount, 0)
  return (
    <Section title={L(`Всего: ${money(total)}`, `Барлығы: ${money(total)}`, `Total: ${money(total)}`)} hint={L('Без возвращённых оплат', 'Қайтарылған төлемдерсіз', 'Without refunded payments')}>
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Select value={kind} onChange={(e) => setKind(e.target.value)} aria-label={L('За что', 'Не үшін', 'What for')}>
          <option value="">{L('Все начисления', 'Барлық есептеулер', 'Every kind')}</option>
          {CHARGE_KINDS.map((k) => <option key={k} value={k}>{labels.charge[k]}</option>)}
        </Select>
        <Select value={method} onChange={(e) => setMethod(e.target.value)} aria-label={L('Способ', 'Тәсілі', 'Method')}>
          <option value="">{L('Любой способ', 'Кез келген тәсіл', 'Any method')}</option>
          {[...PAY_METHODS, 'import' as const].map((k) => <option key={k} value={k}>{labels.method[k]}</option>)}
        </Select>
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={L('С даты', 'Күннен', 'From')} />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label={L('По дату', 'Күнге дейін', 'To')} />
      </div>
      <Table min={760} head={['№', L('Дата', 'Күні', 'Date'), L('Студент', 'Студент', 'Student'), L('За что', 'Не үшін', 'What for'), L('Способ', 'Тәсілі', 'Method'), L('Сумма', 'Сома', 'Amount'), L('Принял', 'Қабылдаған', 'Recorded by')]}>
        {shown.slice(0, limit).map((r) => (
          <tr key={r.id} className={r.refundedAt ? 'text-muted' : ''}>
            <td className="tabular">{r.receiptNo}</td>
            <td>{day(r.paidOn)}</td>
            <td><button className="text-left font-medium hover:text-primary" onClick={() => onOpen(r.studentId)}>{r.fullName}</button><p className="text-[12.5px] text-muted">{r.groupName}</p></td>
            <td>{r.title}</td>
            <td>{labels.method[r.method]}</td>
            <td className="tabular font-semibold">{r.refundedAt ? <s>{money(r.amount)}</s> : money(r.amount)}</td>
            <td>{r.recordedBy}</td>
          </tr>
        ))}
      </Table>
      {shown.length > limit && <Button className="mt-3" size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE)}>{L('Показать ещё', 'Тағы көрсету', 'Show more')}</Button>}
    </Section>
  )
}

function Account({ id, canEdit, onClose, onChange }: { id: string; canEdit: boolean; onClose: () => void; onChange: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  const state = useOp('payAccount', { id })
  const { act, busy } = useAct(state.reload, onChange)
  const [doing, setDoing] = useState<{ kind: 'pay'; charge: ChargeView } | { kind: 'cancel' | 'refund'; id: string; title: string } | null>(null)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PayMethod>('cash')
  const [paidOn, setPaidOn] = useState(isoDay(clockNow()))
  const [reason, setReason] = useState('')
  const start = (d: NonNullable<typeof doing>) => { setDoing(d); setReason(''); if (d.kind === 'pay') setAmount(String(d.charge.left)) }
  const submit = async () => {
    if (!doing) return
    const ok = doing.kind === 'pay'
      ? await act('payRecord', { chargeId: doing.charge.id, amount: Number(amount), method, paidOn, comment: reason }, L('Оплата записана', 'Төлем жазылды', 'Payment recorded'))
      : doing.kind === 'cancel'
        ? await act('payCancelCharge', { id: doing.id, reason }, L('Начисление отменено', 'Есептеу жойылды', 'Charge cancelled'))
        : await act('payRefund', { id: doing.id, reason }, L('Возврат записан', 'Қайтару жазылды', 'Refund recorded'))
    if (ok) setDoing(null)
  }
  return (
    <Modal open onClose={onClose} size="lg" title={state.data?.account.fullName ?? '…'} description={state.data && [state.data.account.groupName, labels.funding[state.data.account.funding], state.data.account.contractNo].filter(Boolean).join(' · ')}>
      <Loaded state={state}>
        {({ account, charges, payments }) => (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3"><b className="tabular text-[22px]">{account.debt ? money(account.debt) : L('Долга нет', 'Қарыз жоқ', 'Nothing due')}</b><Badge tone={labels.pay[account.status][1]}>{labels.pay[account.status][0]}</Badge></div>
            {doing && (
              <form className="space-y-3 rounded-[14px] bg-bg p-4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
                <p className="text-[14px] font-semibold">
                  {doing.kind === 'pay' ? L(`Принять оплату: ${doing.charge.title}`, `Төлем қабылдау: ${doing.charge.title}`, `Record a payment: ${doing.charge.title}`)
                    : doing.kind === 'cancel' ? L(`Отменить начисление: ${doing.title}`, `Есептеуді жою: ${doing.title}`, `Cancel the charge: ${doing.title}`) : L(`Вернуть оплату ${doing.title}`, `Төлемді қайтару ${doing.title}`, `Refund payment ${doing.title}`)}
                </p>
                {doing.kind === 'pay' && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label={L('Сумма, ₸', 'Сома, ₸', 'Amount, ₸')} htmlFor="pay-sum"><Input id="pay-sum" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} /></Field>
                    <Field label={L('Способ', 'Тәсілі', 'Method')} htmlFor="pay-how"><Select id="pay-how" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{PAY_METHODS.map((m) => <option key={m} value={m}>{labels.method[m]}</option>)}</Select></Field>
                    <Field label={L('Дата', 'Күні', 'Date')} htmlFor="pay-day"><Input id="pay-day" type="date" value={paidOn} max={isoDay(clockNow())} onChange={(e) => setPaidOn(e.target.value)} /></Field>
                  </div>
                )}
                <Field label={doing.kind === 'pay' ? L('Комментарий, если нужен', 'Пікір, қажет болса', 'Comment, if needed') : L('Причина', 'Себебі', 'Reason')} htmlFor="pay-why"><Input id="pay-why" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                <div className="flex gap-2"><Button size="sm" type="submit" loading={busy} variant={doing.kind === 'pay' ? 'primary' : 'danger'}>{L('Записать', 'Жазу', 'Save')}</Button><Button size="sm" type="button" variant="ghost" onClick={() => setDoing(null)}>{L('Не сейчас', 'Кейін', 'Not now')}</Button></div>
              </form>
            )}
            <div>
              <h3 className="mb-2 text-[14px] font-semibold">{L('Начисления', 'Есептеулер', 'Charges')}</h3>
              <Rows>
                {charges.map((c) => (
                  <Row key={c.id} title={c.title} meta={c.cancelledAt ? L(`Отменено: ${c.cancelReason}`, `Жойылды: ${c.cancelReason}`, `Cancelled: ${c.cancelReason}`) : L(`${money(c.amount)}, срок ${day(c.dueDate)}`, `${money(c.amount)}, мерзімі ${day(c.dueDate)}`, `${money(c.amount)}, due ${day(c.dueDate)}`)}>
                    {!c.cancelledAt && <Badge tone={c.left ? (c.overdueDays ? 'error' : 'primary') : 'success'}>{c.left ? L(`осталось ${money(c.left)}`, `${money(c.left)} қалды`, `${money(c.left)} left`) : labels.pay.paid[0]}</Badge>}
                    {canEdit && c.left > 0 && <Button size="sm" variant="secondary" onClick={() => start({ kind: 'pay', charge: c })}>{L('Принять оплату', 'Төлем қабылдау', 'Record payment')}</Button>}
                    {canEdit && !c.cancelledAt && c.paid === 0 && <Button size="sm" variant="ghost" onClick={() => start({ kind: 'cancel', id: c.id, title: c.title })}>{L('Отменить', 'Жою', 'Cancel')}</Button>}
                  </Row>
                ))}
              </Rows>
            </div>
            <div>
              <h3 className="mb-2 text-[14px] font-semibold">{L('Оплаты', 'Төлемдер', 'Payments')}</h3>
              {!payments.length && <p className="text-[13.5px] text-muted">{L('Оплат ещё нет', 'Төлемдер әлі жоқ', 'No payments yet')}</p>}
              <Rows>
                {payments.map((p) => (
                  <Row key={p.id} title={`№${p.receiptNo} · ${money(p.amount)}`} meta={[day(p.paidOn), labels.method[p.method], p.recordedBy, p.refundedAt && L(`возвращено: ${p.refundReason}`, `қайтарылды: ${p.refundReason}`, `refunded: ${p.refundReason}`)].filter(Boolean).join(' · ')}>
                    {canEdit && !p.refundedAt && <Button size="sm" variant="ghost" onClick={() => start({ kind: 'refund', id: p.id, title: `№${p.receiptNo}` })}>{L('Вернуть', 'Қайтару', 'Refund')}</Button>}
                  </Row>
                ))}
              </Rows>
            </div>
          </div>
        )}
      </Loaded>
    </Modal>
  )
}

function ChargeForm({ rows, onClose, onDone }: { rows: AccountRow[]; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { act, busy } = useAct(onDone)
  const [kind, setKind] = useState<ChargeKind>('tuition')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState(plusDays(isoDay(clockNow()), 14))
  const [picked, setPicked] = useState<Set<string>>(new Set())
  // tuition is for fee-paying students, the dormitory fee for residents
  const fits = rows.filter((r) => (kind !== 'tuition' || r.funding === 'paid') && (kind !== 'dorm' || r.dorm))
  const filter = useFilter(fits)
  const chosen = fits.filter((r) => picked.has(r.studentId))
  const all = filter.shown.length > 0 && filter.shown.every((r) => picked.has(r.studentId))
  const toggle = (ids: string[], on: boolean) => { const n = new Set(picked); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); setPicked(n) }
  return (
    <Modal open onClose={onClose} size="lg" title={L('Новое начисление', 'Жаңа есептеу', 'New charge')}
      footer={<Button loading={busy} disabled={!chosen.length} onClick={async () => { if (await act('payAddCharges', { studentIds: chosen.map((r) => r.studentId), kind, title, amount: Number(amount), dueDate }, L(`Начислено: ${chosen.length}`, `Есептелді: ${chosen.length}`, `Charged: ${chosen.length}`))) onClose() }}>{L(`Начислить (${chosen.length})`, `Есептеу (${chosen.length})`, `Charge (${chosen.length})`)}</Button>}>
      <div className="space-y-4">
        <div className={FULL_FORM}>
          <Field label={L('За что', 'Не үшін', 'What for')} htmlFor="ch-kind"><Select id="ch-kind" value={kind} onChange={(e) => setKind(e.target.value as ChargeKind)}>{CHARGE_KINDS.map((k) => <option key={k} value={k}>{labels.charge[k]}</option>)}</Select></Field>
          <Field label={L('Назначение', 'Мақсаты', 'Purpose')} htmlFor="ch-title"><Input id="ch-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={L('Обучение, 2 семестр', 'Оқу ақысы, 2 семестр', 'Tuition, semester 2')} /></Field>
          <Field label={L('Сумма каждому, ₸', 'Әрқайсысына сома, ₸', 'Amount each, ₸')} htmlFor="ch-sum"><Input id="ch-sum" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} /></Field>
          <Field label={L('Оплатить до', 'Төлеу мерзімі', 'Pay by')} htmlFor="ch-due"><Input id="ch-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
        </div>
        <Filters filter={filter} />
        <Checkbox checked={all} onChange={(on) => toggle(filter.shown.map((r) => r.studentId), on)} label={L(`Выбрать всех в списке (${filter.shown.length})`, `Тізімдегі барлығын таңдау (${filter.shown.length})`, `Select everyone listed (${filter.shown.length})`)} />
        <div className="scrollbar-thin max-h-64 space-y-2 overflow-y-auto rounded-[12px] border border-line p-3">
          {filter.shown.map((r) => <Checkbox key={r.studentId} checked={picked.has(r.studentId)} onChange={(on) => toggle([r.studentId], on)} label={`${r.fullName} · ${r.groupName}`} />)}
        </div>
      </div>
    </Modal>
  )
}

/** finds the columns by their names, so the accounting program may keep its own order */
const COLUMN = { key: /иин|жсн|iin|договор|шарт|contract/i, debt: /долг|задолж|қарыз|debt|остат/i, due: /срок|дата|мерзім|due/i }
function ImportForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { money } = useFormat()
  const toast = useToast()
  const { act, busy } = useAct()
  const [file, setFile] = useState<{ name: string; rows: { key: string; debt: number; dueDate?: string }[] } | null>(null)
  const [check, setCheck] = useState<Awaited<ReturnType<typeof run>>>()
  function run(f: NonNullable<typeof file>, apply: boolean) { return act('payImport', { fileName: f.name, rows: f.rows, apply }) }
  const load = async (f: File) => {
    try {
      const [head = [], ...lines] = await readSheet(f)
      const at = (re: RegExp) => head.findIndex((h) => re.test(h))
      const [key, debt, due] = [at(COLUMN.key), at(COLUMN.debt), at(COLUMN.due)]
      if (key < 0 || debt < 0) return toast({ kind: 'error', title: L('Нет столбцов «ИИН» или «Договор» и «Долг»', '«ЖСН» немесе «Шарт» және «Қарыз» бағандары жоқ', 'The columns “IIN” or “Contract” and “Debt” are missing') })
      const next = { name: f.name, rows: lines.map((l) => ({ key: l[key] ?? '', debt: sheetMoney(l[debt]), dueDate: due < 0 ? undefined : sheetDate(l[due]) })) }
      setFile(next)
      setCheck(await run(next, false))
    } catch {
      toast({ kind: 'error', title: L('Файл не читается. Подойдут .xlsx и .csv', 'Файл оқылмайды. .xlsx және .csv жарайды', 'The file cannot be read. Use .xlsx or .csv') })
    }
  }
  const bad = check ? check.invalidRows.length + check.repeated.length : 0
  return (
    <Modal open onClose={onClose} size="lg" title={L('Файл из учётной программы', 'Есеп бағдарламасынан файл', 'File from the accounting program')} description={L('Первая строка: «ИИН» или «Договор», «Долг», «Срок»', 'Бірінші жол: «ЖСН» немесе «Шарт», «Қарыз», «Мерзім»', 'First row: “IIN” or “Contract”, “Debt”, “Due”')}
      footer={check && !check.applied && <Button loading={busy} disabled={!check.changes.length || bad > 0} onClick={async () => { if (file && (await run(file, true))) { toast({ kind: 'success', title: L('Долги обновлены', 'Қарыздар жаңартылды', 'Debts updated') }); onDone(); onClose() } }}>{L(`Применить (${check.changes.length})`, `Қолдану (${check.changes.length})`, `Apply (${check.changes.length})`)}</Button>}>
      <div className="space-y-4">
        <SheetPick label={file?.name ?? L('Перетащите файл или выберите его. До проверки ничего не меняется.', 'Файлды сүйреңіз немесе таңдаңыз. Тексеруге дейін ештеңе өзгермейді.', 'Drop a file or choose one. Nothing changes until you apply it.')} onPick={load} />
        {check && (
          <>
            <p className="text-[14px]">{L(`Прочитано строк: ${check.read}. Изменится долгов: ${check.changes.length}.`, `Оқылған жол: ${check.read}. Өзгеретін қарыз: ${check.changes.length}.`, `Rows read: ${check.read}. Debts that change: ${check.changes.length}.`)}</p>
            {check.notFound.length > 0 && <Note tone="warning">{L('Не нашли в портале, строки пропустим: ', 'Порталда табылмады, жолдар өткізіледі: ', 'Not found in the portal, these rows are skipped: ')}{check.notFound.slice(0, 10).join(', ')}{check.notFound.length > 10 && ` +${check.notFound.length - 10}`}</Note>}
            {bad > 0 && <Note tone="error">{L('Исправьте в файле: неверная сумма или повтор у ', 'Файлда түзетіңіз: сома қате немесе қайталанған: ', 'Fix in the file: a wrong amount or a repeat for ')}{[...check.invalidRows, ...check.repeated].slice(0, 10).join(', ')}</Note>}
            {check.changes.length > 0 && (
              <Table min={420} head={[L('Студент', 'Студент', 'Student'), L('Было', 'Болған', 'Before'), L('Станет', 'Болады', 'After')]}>
                {check.changes.slice(0, 100).map((c) => <tr key={c.studentId}><td>{c.fullName}</td><td className="tabular">{money(c.before)}</td><td className="tabular font-semibold">{money(c.after)}</td></tr>)}
              </Table>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
