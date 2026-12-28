import { Banknote, BellRing, Download, ArrowUpRight, Wallet, CalendarClock, BedDouble, GraduationCap, ReceiptText, Utensils } from 'lucide-react'
import type { AccountRow } from '@/core/ops/payments'
import { isoDay } from '@/core/kit'
import { clockNow } from '@/utils/clock'
import { useFormat, useL } from '@/features/work/ui'
import type { OpResult } from '@/core/routes'
import type { JournalRow } from './Journal'
import { useWords, whenOf } from './kit'
import { cn } from '@/utils'
import { Button } from '@/components/ui/Button'
import { useLabels } from '@/features/work/labels'

const ICONS = { tuition: GraduationCap, dorm: BedDouble, meals: Utensils, other: ReceiptText }

export function FinanceOverview({ data, rows, journal, canEdit, onCash, onRemind, onExport, onDebts, onSoon, onJournal, onStudent, onGroups }: {
  data: OpResult<'payOverview'>; rows: AccountRow[]; journal: JournalRow[]; canEdit: boolean
  onCash: () => void; onRemind: () => void; onExport: () => void; onDebts: () => void; onSoon: () => void; onJournal: () => void; onStudent: (id: string) => void; onGroups: () => void
}) {
  const L = useL()
  const { money, day } = useFormat()
  const words = useWords()
  const labels = useLabels()
  const today = isoDay(clockNow())
  const receipts = journal.filter(p => p.paidOn === today && !p.refundedAt)
  const due = rows.filter(r => ['overdue', 'soon'].includes(whenOf(r) ?? '')).sort((a,b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
  const kinds = data.kinds.filter(k => k.charged > 0)
  const cards = [
    { title: L('Поступило сегодня','Бүгін түсті','Received today'), value: money(receipts.reduce((n,p)=>n+p.amount,0)), note: L(`Операций: ${receipts.length}`, `Операциялар: ${receipts.length}`, `Transactions: ${receipts.length}`), icon: Banknote, click: onJournal },
    { title: L('Общая задолженность','Жалпы қарыз','Total outstanding'), value: money(data.debt), note: words.students(data.debtors), icon: Wallet, click: onDebts },
    { title: L('Ближайшие сроки','Жақын мерзімдер','Upcoming deadlines'), value: String(due.filter(r=>whenOf(r)==='soon').length), note: L(`Просрочено: ${data.overdue}`,`Мерзімі өткен: ${data.overdue}`,`Overdue: ${data.overdue}`), icon: CalendarClock, click: onSoon },
  ]
  return <div className="space-y-6">
    {canEdit && <div className="flex flex-wrap items-center gap-2">
      <Button icon={<Banknote className="size-4"/>} onClick={onCash}>{L('Записать наличную оплату','Қолма-қол төлемді жазу','Record cash payment')}</Button>
      <Button variant="outline" icon={<BellRing className="size-4"/>} onClick={onRemind} disabled={!due.length}>{L('Напомнить о долгах','Қарызды еске салу','Remind about debts')}</Button>
      <Button variant="outline" icon={<Download className="size-4"/>} onClick={onExport} disabled={!rows.length}>{L('Отчёт Excel','Excel есебі','Excel report')}</Button>
    </div>}
    <div className="grid gap-3 lg:grid-cols-3">{cards.map(({title,value,note,icon:Icon,click})=><button key={title} onClick={click} className="rounded-xl border border-line bg-surface p-5 text-left hover:border-primary/50">
      <div className="flex items-center justify-between gap-2 text-sm text-muted"><span>{title}</span><Icon className="size-5 text-primary"/></div>
      <p className="mt-3 text-2xl font-semibold tabular tracking-tight">{value}</p><p className="mt-1 flex items-center justify-between text-sm text-muted">{note}<ArrowUpRight className="size-4"/></p>
    </button>)}</div>
    {!!kinds.length&&<div className={cn('grid gap-4', kinds.length===3?'lg:grid-cols-3':kinds.length>1&&'lg:grid-cols-2')}>{kinds.map(({kind,charged,left})=>{
      const paid=charged-left
      const Icon=ICONS[kind]
      return <section key={kind} className="rounded-xl border border-line p-5"><h2 className="flex items-center gap-2 font-semibold"><Icon className="size-5 text-primary"/>{labels.charge[kind]}</h2>
      {kind==='tuition'&&<p className="mt-1 text-sm text-muted">{L('Платное отделение','Ақылы бөлім','Fee-paying students')} · {words.students(data.paidStudents)}</p>}
      <div className="mt-4 grid grid-cols-2 gap-3"><div><p className="text-sm text-muted">{L('Оплачено','Төленді','Paid')}</p><p className="text-xl font-semibold tabular">{money(paid)}</p></div><div><p className="text-sm text-muted">{L('Осталось оплатить','Төлеуге қалды','Outstanding')}</p><p className="text-xl font-semibold tabular">{money(left)}</p></div></div>
      <div className="mt-4 h-2 rounded-full bg-line-soft"><div className="h-full rounded-full bg-primary" style={{width: `${Math.min(100,paid/charged*100)}%`}}/></div>
      <p className="mt-2 text-xs text-muted">{L('Начислено','Есептелді','Charged')}: {money(charged)}</p></section>
    })}</div>}
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-xl border border-line p-5"><h2 className="font-semibold">{L('Сроки оплаты','Төлем мерзімдері','Payment deadlines')}</h2><p className="mt-1 text-sm text-muted">{L('Просроченные и ближайшие 7 дней','Өткен және келесі 7 күн','Overdue and next 7 days')}</p>
        {!due.length&&<p className="py-4 text-sm text-muted">{L('Нет срочных оплат','Шұғыл төлемдер жоқ','No urgent payments')}</p>}
        <ul className="mt-3 divide-y divide-line">{due.slice(0,5).map(r=><li key={r.studentId}><button onClick={()=>onStudent(r.studentId)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:text-primary"><span><span className="block text-sm font-medium">{r.fullName}</span><span className="text-xs text-muted">{r.groupName} · {day(r.dueDate)}</span></span><span className={`shrink-0 text-sm font-semibold ${r.overdueDays?'text-error':''}`}>{money(r.debt)}</span></button></li>)}</ul>
        <button onClick={onDebts} className="mt-3 text-sm font-medium text-primary">{L('Все задолженности','Барлық қарыздар','All outstanding balances')} →</button>
      </section>
      <section className="rounded-xl border border-line p-5"><h2 className="font-semibold">{L('Сбор платежей','Төлем жинау','Payment collection')}</h2><p className="mt-1 text-sm text-muted">{L('Поступило за месяц','Ай ішінде түсті','Received this month')}</p><p className="mt-2 text-2xl font-semibold tabular">{money(data.receivedMonth)}</p>
        <div className="mt-4 space-y-3">{kinds.map(k=><div key={k.kind}><div className="flex justify-between text-sm"><span>{labels.charge[k.kind]}</span><span className="tabular text-muted">{Math.round((k.charged-k.left)/k.charged*100)}%</span></div><div className="mt-1.5 h-2 rounded-full bg-line-soft"><div className="h-full rounded-full bg-primary" style={{width:`${Math.min(100,(k.charged-k.left)/k.charged*100)}%`}}/></div></div>)}</div>
        <button onClick={onGroups} className="mt-4 text-sm font-medium text-primary">{L('Статистика по группам','Топтар бойынша статистика','Statistics by group')} →</button>
      </section>
    </div>
  </div>
}
