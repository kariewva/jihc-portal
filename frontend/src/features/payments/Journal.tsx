import { useState } from 'react'
import { CHARGE_KINDS, PAY_METHODS } from '@/core/ops/payments'
import type { ChargeKind, PaymentRow } from '@/core/db'
import { useLabels } from '@/features/work/labels'
import { useFormat, useL } from '@/features/work/ui'
import { cn } from '@/utils'
import { Pick, sum } from './kit'

const PAGE = 60
export type JournalRow = PaymentRow & { fullName: string; groupName: string; title: string; kind: ChargeKind }
const dateField = 'h-10 rounded-[8px] border border-[#c3cddb] bg-surface px-2.5 text-[14px]'

/** Payments by day, with the total of each day: what the desk checks against the cash box and the bank */
export function Journal({ rows, onOpen, initialDay = "" }: { rows: JournalRow[]; onOpen: (id: string) => void; initialDay?: string }) {
  const L = useL()
  const labels = useLabels()
  const { money, dayFull } = useFormat()
  const [kind, setKind] = useState('')
  const [method, setMethod] = useState('')
  const [from, setFrom] = useState(initialDay)
  const [to, setTo] = useState(initialDay)
  const [limit, setLimit] = useState(PAGE)
  const shown = rows
    .filter((r) => (!kind || r.kind === kind) && (!method || r.method === method) && (!from || r.paidOn >= from) && (!to || r.paidOn <= to))
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.receiptNo - a.receiptNo)
  const total = (list: JournalRow[]) => list.reduce((a, r) => a + (r.refundedAt ? 0 : r.amount), 0)
  const days = [...new Set(shown.slice(0, limit).map((r) => r.paidOn))]
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="-ml-2 flex flex-wrap items-center gap-1">
          <Pick label={L('За что', 'Не үшін', 'What for')} value={kind} onChange={setKind}>
            <option value="">{L('За всё', 'Барлығы үшін', 'For everything')}</option>
            {CHARGE_KINDS.map((k) => (
              <option key={k} value={k}>
                {labels.charge[k]}
              </option>
            ))}
          </Pick>
          <Pick label={L('Способ', 'Тәсілі', 'Method')} value={method} onChange={setMethod}>
            <option value="">{L('Любой способ', 'Кез келген тәсіл', 'Any method')}</option>
            {[...PAY_METHODS, 'import' as const].map((k) => (
              <option key={k} value={k}>
                {labels.method[k]}
              </option>
            ))}
          </Pick>
          <label className="ml-2 flex items-center gap-2 text-[14px] text-muted">
            {L('с', 'бастап', 'from')}
            <input type="date" className={dateField} value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="ml-2 flex items-center gap-2 text-[14px] text-muted">
            {L('по', 'дейін', 'to')}
            <input type="date" className={dateField} value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
        </div>
        <p className="text-[14px] text-muted">
          {L('Без возвратов', 'Қайтарусыз', 'Without refunds')} <b className="tabular ml-1 text-[18px] font-semibold text-ink">{money(total(shown))}</b>
        </p>
      </div>
      {!shown.length && (
        <p className="mt-4 border-t border-line py-10 text-[15px] text-muted">{L('За этот период оплат нет', 'Бұл кезеңде төлем жоқ', 'No payments in this period')}</p>
      )}
      <div className="mt-4 space-y-7">
        {days.map((d) => (
          <section key={d}>
            <h2 className="sticky top-[var(--header-h)] z-10 flex justify-between gap-4 border-b border-ink bg-surface pt-3 pb-2 text-[14px] font-semibold">
              <span>{dayFull(d)}</span>
              <span className="tabular">{money(total(shown.filter((r) => r.paidOn === d)))}</span>
            </h2>
            <ul className="divide-y divide-line-soft">
              {shown
                .slice(0, limit)
                .filter((r) => r.paidOn === d)
                .map((r) => (
                  <li
                    key={r.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5 py-2.5 text-[14px] md:grid-cols-[3.5rem_minmax(0,1.3fr)_minmax(0,1.2fr)_7.5rem_6.5rem]"
                  >
                    <span className="tabular text-muted max-md:hidden">{r.receiptNo}</span>
                    <button className="min-w-0 truncate text-left text-[15px] font-medium hover:text-primary hover:underline" onClick={() => onOpen(r.studentId)}>
                      {r.fullName} <span className="text-[13px] font-normal text-muted">{r.groupName}</span>
                    </button>
                    <span className="truncate text-muted max-md:order-3">{r.title}</span>
                    <span className="text-muted max-md:order-4 max-md:text-right">{r.refundedAt ? L('Возвращено', 'Қайтарылды', 'Refunded') : labels.method[r.method]}</span>
                    <span className={cn('tabular text-right text-[15px] font-semibold', r.refundedAt && 'font-normal text-muted line-through')}>{sum(r.amount)}</span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      {shown.length > limit && (
        <button className="mt-5 h-11 w-full rounded-[8px] bg-line-soft text-[14px] font-medium hover:bg-line" onClick={() => setLimit(limit + PAGE)}>
          {L(`Показать ещё, осталось ${shown.length - limit}`, `Тағы көрсету, ${shown.length - limit} қалды`, `Show more, ${shown.length - limit} left`)}
        </button>
      )}
    </div>
  )
}

/** Stands beside the list until a student is chosen */
export function Recent({ rows, canEdit, onOpen }: { rows: JournalRow[]; canEdit: boolean; onOpen: (id: string) => void }) {
  const L = useL()
  const labels = useLabels()
  const { day } = useFormat()
  const last = [...rows]
    .filter((r) => !r.refundedAt)
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.receiptNo - a.receiptNo)
    .slice(0, 8)
  return (
    <div>
      <p className="text-[15px] text-muted">
        {canEdit
          ? L('Выберите студента слева, чтобы принять оплату.', 'Төлем қабылдау үшін сол жақтан студентті таңдаңыз.', 'Choose a student on the left to take a payment.')
          : L('Выберите студента слева, чтобы увидеть его оплаты.', 'Төлемдерін көру үшін сол жақтан студентті таңдаңыз.', 'Choose a student on the left to see their payments.')}
      </p>
      <h2 className="mt-7 border-b border-line pb-2 text-[14px] font-semibold">{L('Последние оплаты', 'Соңғы төлемдер', 'Latest payments')}</h2>
      <ul className="divide-y divide-line-soft">
        {last.map((r) => (
          <li key={r.id}>
            <button onClick={() => onOpen(r.studentId)} className="flex w-full items-baseline justify-between gap-3 py-2.5 text-left hover:text-primary">
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-medium">{r.fullName}</span>
                <span className="block text-[13px] text-muted">
                  {day(r.paidOn)}, {labels.method[r.method].toLowerCase()}
                </span>
              </span>
              <span className="tabular text-[14px] font-semibold">{sum(r.amount)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

