import { useState } from 'react'
import { X } from 'lucide-react'
import { PAY_METHODS, type AccountRow, type ChargeView } from '@/core/ops/payments'
import type { PayMethod, PaymentRow } from '@/core/db'
import { isoDay } from '@/core/kit'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { useLabels } from '@/features/work/labels'
import { Loaded, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { clockNow } from '@/utils/clock'
import { sum, useWords } from './kit'

/** One student at the desk: what is due, taking the money, and what was paid before */
export function Account({ id, canEdit, onClose, onChange, inModal }: { id: string; canEdit: boolean; onClose: () => void; onChange: () => void; inModal?: boolean }) {
  const { t } = useI18n()
  const labels = useLabels()
  const state = useOp('payAccount', { id })
  const [taken, setTaken] = useState<PaymentRow | null>(null)
  return (
    <Loaded state={state}>
      {({ account, charges, payments }) => (
        <div>
          {!inModal && (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[20px] leading-tight font-semibold tracking-[-0.015em]">{account.fullName}</h2>
                <p className="mt-1 text-[14px] text-muted">{describe(account, labels.funding[account.funding])}</p>
              </div>
              <button
                onClick={onClose}
                aria-label={t.common.close}
                className="-mt-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line-soft hover:text-ink"
              >
                <X className="size-[18px]" />
              </button>
            </div>
          )}
          <div className={inModal ? '' : 'mt-5'}>
            {taken ? (
              <Receipt payment={taken} left={account.debt} onMore={() => setTaken(null)} />
            ) : (
              <Money
                key={charges.map((c) => c.left).join()}
                account={account}
                charges={charges}
                canEdit={canEdit}
                onDone={(p) => {
                  setTaken(p)
                  state.reload()
                  onChange()
                }}
              />
            )}
          </div>
          <History
            charges={charges}
            payments={payments}
            canEdit={canEdit}
            onDone={() => {
              state.reload()
              onChange()
            }}
          />
        </div>
      )}
    </Loaded>
  )
}
// oxlint-disable-next-line react/only-export-components
export const describe = (a: AccountRow, funding: string) => [a.groupName, funding, a.contractNo].filter(Boolean).join(', ')

/** Takes the place of the form, so a second click never records the money twice */
function Receipt({ payment, left, onMore }: { payment: PaymentRow; left: number; onMore: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  return (
    <div className="border-y border-line py-5" role="status">
      <p className="text-[14px] font-medium text-success">{L('Оплата записана', 'Төлем жазылды', 'Payment recorded')}</p>
      <p className="tabular mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em]">{money(payment.amount)}</p>
      <p className="mt-1 text-[14px] text-muted">
        {L('Квитанция', 'Түбіртек', 'Receipt')} {payment.receiptNo}, {day(payment.paidOn)}, {labels.method[payment.method].toLowerCase()}
      </p>
      <p className="mt-3 text-[14px]">
        {left ? L(`Осталось ${money(left)}`, `${money(left)} қалды`, `${money(left)} left`) : L('Долга больше нет', 'Қарыз жоқ', 'Nothing left to pay')}
      </p>
      {left > 0 && (
        <Button size="sm" variant="outline" className="mt-3 rounded-[8px]" onClick={onMore}>
          {L('Принять ещё оплату', 'Тағы төлем қабылдау', 'Take another payment')}
        </Button>
      )}
    </div>
  )
}

function Money({ account, charges, canEdit, onDone }: { account: AccountRow; charges: ChargeView[]; canEdit: boolean; onDone: (p: PaymentRow) => void }) {
  const L = useL()
  const labels = useLabels()
  const words = useWords()
  const { day, money } = useFormat()
  const { act, busy } = useAct()
  const open = charges.filter((c) => c.left > 0)
  const [picked, setPicked] = useState(open[0]?.id)
  const charge = open.find((c) => c.id === picked)
  const [amount, setAmount] = useState(String(open[0]?.left ?? ''))
  const [method, setMethod] = useState<PayMethod>('cash')
  const [paidOn, setPaidOn] = useState(isoDay(clockNow()))
  const [comment, setComment] = useState('')
  if (!open.length || !charge)
    return (
      <p className="border-t border-line pt-5 text-[16px] font-semibold text-success">
        {account.charged ? L('Всё оплачено', 'Бәрі төленген', 'Everything is paid') : L('Начислений нет', 'Есептеу жоқ', 'No charges')}
      </p>
    )

  const value = Number(amount)
  const rest = charge.left - value
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        const p = await act('payRecord', { chargeId: charge.id, amount: value, method, paidOn, comment })
        if (p) onDone(p)
      }}
    >
      <fieldset>
        <legend className="sr-only">{L('За что платят', 'Не үшін төлейді', 'What is being paid')}</legend>
        <div className="divide-y divide-line border-y border-line">
          {open.map((c) => (
            <label key={c.id} className={cn('flex items-start gap-3 py-3', canEdit && 'cursor-pointer')}>
              {canEdit && (
                <input
                  type="radio"
                  name="charge"
                  checked={c.id === picked}
                  onChange={() => {
                    setPicked(c.id)
                    setAmount(String(c.left))
                  }}
                  className="mt-1 size-4 accent-[var(--color-primary)]"
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{c.title}</span>
                <span className={cn('block text-[13px]', c.overdueDays ? 'text-error' : 'text-muted')}>
                  {c.overdueDays ? words.late(c.overdueDays) : L(`до ${day(c.dueDate)}`, `мерзімі ${day(c.dueDate)}`, `by ${day(c.dueDate)}`)}
                </span>
              </span>
              <span className="tabular text-right text-[15px] font-semibold whitespace-nowrap">{sum(c.left)} ₸</span>
            </label>
          ))}
        </div>
      </fieldset>
      {open.length > 1 && (
        <p className="flex justify-between py-3 text-[14px]">
          <span className="text-muted">{L('Всего долг', 'Барлық қарыз', 'Total due')}</span>
          <b className="tabular font-semibold">{money(account.debt)}</b>
        </p>
      )}

      {canEdit && (
        <div className="mt-4 space-y-4">
          <Field
            label={L('Сумма, ₸', 'Сома, ₸', 'Amount, ₸')}
            htmlFor="pay-sum"
            hint={value > 0 && rest > 0 ? L(`Останется ${money(rest)}`, `${money(rest)} қалады`, `${money(rest)} will be left`) : undefined}
            error={rest < 0 ? L(`Больше долга на ${money(-rest)}`, `Қарыздан ${money(-rest)} артық`, `${money(-rest)} more than is due`) : undefined}
          >
            <Input
              id="pay-sum"
              inputMode="numeric"
              className="tabular h-13 rounded-[10px] border-[#c3cddb] text-[22px] font-semibold"
              value={amount && sum(value)}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 9))}
            />
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium">{L('Как заплатили', 'Қалай төледі', 'How it was paid')}</legend>
            <div className="grid grid-cols-3 gap-2">
              {PAY_METHODS.map((m) => (
                <label
                  key={m}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-center rounded-[8px] border px-1.5 text-center text-[13.5px] leading-tight has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-bright',
                    method === m ? 'border-primary bg-ice font-semibold text-deep' : 'border-[#c3cddb] hover:bg-line-soft',
                  )}
                >
                  <input type="radio" name="method" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />
                  {m === 'card' ? L('Карта', 'Карта', 'Card') : labels.method[m]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field label={L('Дата', 'Күні', 'Date')} htmlFor="pay-day">
              <Input id="pay-day" type="date" className="rounded-[8px] border-[#c3cddb]" value={paidOn} max={isoDay(clockNow())} onChange={(e) => setPaidOn(e.target.value)} />
            </Field>
            <Field label={L('Комментарий', 'Пікір', 'Comment')} htmlFor="pay-why">
              <Input id="pay-why" className="rounded-[8px] border-[#c3cddb]" value={comment} onChange={(e) => setComment(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" variant="solid" className="h-12 w-full rounded-[10px] text-[15px]" loading={busy} disabled={value <= 0 || rest < 0}>
            {value > 0 ? L(`Принять ${money(value)}`, `${money(value)} қабылдау`, `Take ${money(value)}`) : L('Принять оплату', 'Төлем қабылдау', 'Take the payment')}
          </Button>
        </div>
      )}
    </form>
  )
}

function History({ charges, payments, canEdit, onDone }: { charges: ChargeView[]; payments: PaymentRow[]; canEdit: boolean; onDone: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { money, day } = useFormat()
  const { act, busy } = useAct(onDone)
  const [undo, setUndo] = useState<{ kind: 'refund' | 'cancel'; id: string } | null>(null)
  const [reason, setReason] = useState('')
  const ask = (kind: 'refund' | 'cancel', id: string) => {
    setUndo({ kind, id })
    setReason('')
  }
  const submit = async () => {
    if (!undo) return
    const ok =
      undo.kind === 'refund'
        ? await act('payRefund', { id: undo.id, reason }, L('Возврат записан', 'Қайтару жазылды', 'Refund recorded'))
        : await act('payCancelCharge', { id: undo.id, reason }, L('Начисление отменено', 'Есептеу жойылды', 'Charge cancelled'))
    if (ok) setUndo(null)
  }
  const form = (id: string) =>
    undo?.id === id && (
      <form
        className="mt-2 mb-1 space-y-2"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Field
          label={undo.kind === 'refund' ? L('Почему возвращаем', 'Қайтару себебі', 'Reason for the refund') : L('Почему отменяем', 'Жою себебі', 'Reason for cancelling')}
          htmlFor={`why-${id}`}
        >
          <Input id={`why-${id}`} autoFocus className="rounded-[8px]" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          <Button size="sm" variant="danger" type="submit" loading={busy} disabled={reason.trim().length < 3}>
            {undo.kind === 'refund' ? L('Записать возврат', 'Қайтаруды жазу', 'Record the refund') : L('Отменить начисление', 'Есептеуді жою', 'Cancel the charge')}
          </Button>
          <Button size="sm" variant="ghost" type="button" onClick={() => setUndo(null)}>
            {L('Не нужно', 'Керек емес', 'Never mind')}
          </Button>
        </div>
      </form>
    )
  const quiet = '-mr-2 h-9 shrink-0 rounded-[8px] px-2 text-[13px] text-muted hover:bg-line-soft hover:text-error'
  return (
    <div className="mt-8 space-y-7">
      <section>
        <h3 className="border-b border-line pb-2 text-[14px] font-semibold">{L('Оплаты', 'Төлемдер', 'Payments')}</h3>
        {!payments.length && <p className="py-3 text-[14px] text-muted">{L('Оплат ещё не было', 'Төлемдер әлі жоқ', 'No payments yet')}</p>}
        <ul className="divide-y divide-line-soft">
          {payments.map((p) => (
            <li key={p.id} className="py-2.5">
              <div className="flex items-start gap-3">
                <p className="min-w-0 flex-1 text-[14px]">
                  <span className={cn('tabular block font-medium', p.refundedAt && 'text-muted line-through')}>{money(p.amount)}</span>
                  <span className="block text-[13px] wrap-anywhere text-muted">
                    {L('Квитанция', 'Түбіртек', 'Receipt')} {p.receiptNo}, {day(p.paidOn)}, {labels.method[p.method].toLowerCase()}
                    {p.refundedAt && `. ${L('Возвращено', 'Қайтарылды', 'Refunded')}: ${p.refundReason}`}
                  </span>
                </p>
                {canEdit && !p.refundedAt && (
                  <button className={quiet} onClick={() => ask('refund', p.id)}>
                    {L('Вернуть', 'Қайтару', 'Refund')}
                  </button>
                )}
              </div>
              {form(p.id)}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="border-b border-line pb-2 text-[14px] font-semibold">{L('Все начисления', 'Барлық есептеулер', 'All charges')}</h3>
        <ul className="divide-y divide-line-soft">
          {charges.map((c) => (
            <li key={c.id} className="py-2.5">
              <div className="flex items-start gap-3">
                <p className="min-w-0 flex-1 text-[14px]">
                  <span className={cn('block font-medium', c.cancelledAt && 'text-muted line-through')}>{c.title}</span>
                  <span className="tabular block text-[13px] wrap-anywhere text-muted">
                    {money(c.amount)},{' '}
                    {c.cancelledAt
                      ? `${L('отменено', 'жойылды', 'cancelled')}: ${c.cancelReason}`
                      : c.left
                        ? L(`осталось ${money(c.left)}`, `${money(c.left)} қалды`, `${money(c.left)} left`)
                        : labels.pay.paid[0].toLowerCase()}
                  </span>
                </p>
                {canEdit && !c.cancelledAt && c.paid === 0 && (
                  <button className={quiet} onClick={() => ask('cancel', c.id)}>
                    {L('Отменить', 'Жою', 'Cancel')}
                  </button>
                )}
              </div>
              {form(c.id)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
