import { useState } from 'react'
import { FileUp, Plus } from 'lucide-react'
import type { AccountRow } from '@/core/ops/payments'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/features/auth/AuthProvider'
import { Account, describe } from '@/features/payments/Account'
import { DebtLine, Debts, type View } from '@/features/payments/Debts'
import { FinanceOverview } from '@/features/payments/Overview'
import { downloadXlsx } from '@/utils/sheet'
import { Groups } from '@/features/payments/Groups'
import { Journal, Recent } from '@/features/payments/Journal'
import { ChargeForm, ImportForm } from '@/features/payments/forms'
import { sum, useFilter, useWords, whenOf } from '@/features/payments/kit'
import { useLabels } from '@/features/work/labels'
import { Loaded, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { useMediaQuery } from '@/hooks/useNow'
import { cn } from '@/utils'
import { isoDay } from '@/core/kit'
import { clockNow } from '@/utils/clock'

type Tab = 'overview' | 'accounts' | 'journal' | 'groups'
const NOBODY: AccountRow[] = []

/** The accountant's desk: who owes, taking a payment, the log. The director sees the same without the actions. */
export default function PaymentsPage() {
  const L = useL()
  const words = useWords()
  const labels = useLabels()
  const { money, day } = useFormat()
  const { user } = useAuth()
  const canEdit = user?.role === 'accountant'
  const wide = useMediaQuery('(min-width: 1280px)')
  const [tab, setTab] = useState<Tab>(canEdit ? 'overview' : 'accounts')
  const [view, setView] = useState<View>({ scope: canEdit ? 'all' : 'debt', when: null })
  const [journalDay,setJournalDay] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [form, setForm] = useState<'charge' | 'import' | 'remind' | null>(null)
  const overview = useOp('payOverview')
  const accounts = useOp('payList')
  const journal = useOp('payJournal')
  const rows = accounts.data ?? NOBODY
  const filter = useFilter(rows)
  const refresh = () => [overview, accounts, journal].forEach((s) => s.reload())
  const { act, busy } = useAct(refresh)
  const person = rows.find((r) => r.studentId === open)
  const toRemind = rows.filter((r) => ['overdue', 'soon'].includes(whenOf(r) ?? '')).length
  const beside = wide && tab === 'accounts'

  const resetFilters = () => filter.set({ q: '', group: '', funding: '', dorm: '', status: '' })
  const showDebts = () => { resetFilters(); setOpen(null); setView({scope:'debt',when:null}); setTab('accounts') }
  const saveReport = async () => {
    if (!(await act('logExport', {dataset:'accounts',rows:rows.length}))) return
    downloadXlsx('payments.xlsx', [
      [L('Студент','Студент','Student'), L('Курс','Курс','Year'), L('Группа','Топ','Group'), L('Начислено ₸','Есептелді ₸','Charged ₸'), L('Оплачено ₸','Төленді ₸','Paid ₸'), L('Долг ₸','Қарыз ₸','Outstanding ₸'), L('Срок','Мерзімі','Due date')],
      ...[...rows].sort((a,b)=>(a.course??99)-(b.course??99)||a.groupName.localeCompare(b.groupName,'ru',{numeric:true})||a.fullName.localeCompare(b.fullName,'ru')).map(r=>[r.fullName,r.course??'',r.groupName,r.charged,r.paid,r.debt,r.dueDate??''])
    ])
  }
  const tabs: [Tab, string][] = [
    ['overview', L('Обзор','Шолу','Overview')],
    ['accounts', L('Студенты', 'Студенттер', 'Students')],
    ['journal', L('Журнал оплат', 'Төлем журналы', 'Payment log')],
    ['groups', L('По группам', 'Топтар бойынша', 'By group')],
  ]
  return (
    <div>
      {!canEdit && <Loaded state={overview}>
        {(o) => (
          <header>
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <div>
                <p className="text-[15px] text-muted">
                  {o.debtors
                    ? L(
                        `${words.students(o.debtors)} ${o.debtors % 10 === 1 && o.debtors % 100 !== 11 ? 'должен' : 'должны'} колледжу`,
                        `${words.students(o.debtors)} колледжге қарыз`,
                        `${words.students(o.debtors)} ${o.debtors === 1 ? 'owes' : 'owe'} the college`,
                      )
                    : L('Долгов нет', 'Қарыз жоқ', 'Nobody owes anything')}
                </p>
                <p className="tabular mt-1 text-[36px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap sm:text-[48px]">{sum(o.debt)} ₸</p>
                <p className="mt-3 text-[14px] text-muted">
                  {L('В этом месяце поступило', 'Осы айда түсті:', 'Received this month:')}{' '}
                  <b className="tabular font-semibold whitespace-nowrap text-ink">{money(o.receivedMonth)}</b>
                  {o.lastImport && (
                    <span className="max-sm:block">
                      <span className="max-sm:hidden">. </span>
                      {L(`Файл из учёта загружен ${day(o.lastImport.at)}`, `Есеп файлы жүктелді: ${day(o.lastImport.at)}`, `Accounting file loaded ${day(o.lastImport.at)}`)}
                    </span>
                  )}
                </p>
              </div>

            </div>
            <div className="my-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {(['tuition','dorm','meals','other'] as const).map(kind=>{
                const k=o.kinds.find(x=>x.kind===kind)
                return <div key={kind} className="rounded-xl border border-line p-4"><p className="text-sm font-medium">{labels.charge[kind]}</p><p className="mt-1 text-xl font-semibold tabular">{money(k?.left??0)}</p><p className="text-xs text-muted">{L('Осталось оплатить','Төлеуге қалды','Outstanding')}</p><p className="mt-2 text-xs text-muted">{L('Начислено','Есептелді','Charged')}: {money(k?.charged??0)}</p><p className="text-xs text-muted">{L('Оплачено','Төленді','Paid')}: {money((k?.charged??0)-(k?.left??0))}</p></div>
              })}
            </div>
            <DebtLine
              rows={rows}
              view={view}
              onView={(v) => {
                filter.set({ q: '' })
                setTab('accounts')
                setView(v)
              }}
            />
          </header>
        )}
      </Loaded>}

      <div role="tablist" className="no-scrollbar flex gap-6 overflow-x-auto border-b border-line">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setTab(value)
              setJournalDay('')
              setOpen(null)
              if (value === 'accounts' && canEdit) {resetFilters();setView({scope:'all',when:null})}
            }}
            className={cn('-mb-px h-11 shrink-0 border-b-2 text-[15px]', tab === value ? 'border-ink font-semibold' : 'border-transparent text-muted hover:text-ink')}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        {tab === 'overview' && <Loaded state={overview}>{data=><Loaded state={accounts}>{list=><Loaded state={journal}>{log=><FinanceOverview data={data} rows={list} journal={log} canEdit={canEdit}
          onCash={showDebts} onDebts={showDebts} onSoon={()=>{showDebts();setView({scope:'debt',when:'soon'})}} onRemind={()=>setForm('remind')} onExport={saveReport} onJournal={()=>{setJournalDay(isoDay(clockNow()));setTab('journal')}} onGroups={()=>setTab('groups')} onStudent={id=>{showDebts();setOpen(id)}}/>}</Loaded>}</Loaded>}</Loaded>}
        {canEdit && tab === 'accounts' && <div className="mb-5 flex flex-wrap gap-2"><Button icon={<Plus className="size-4"/>} onClick={()=>setForm('charge')}>{L('Начислить','Есептеу','Add a charge')}</Button><Button variant="outline" icon={<FileUp className="size-4"/>} onClick={()=>setForm('import')}>{L('Загрузить файл','Файл жүктеу','Load a file')}</Button></div>}
        {canEdit && tab === 'accounts' && <DebtLine rows={rows} view={view} onView={v=>{resetFilters();setView(v)}}/>}
        {tab === 'accounts' && (
          <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-10 2xl:grid-cols-[minmax(0,1fr)_400px] 2xl:gap-14">
            <Loaded state={accounts}>{(list) => <Debts rows={list} filter={filter} view={view} onView={setView} openId={open} onOpen={setOpen} grouped={canEdit && !view.when} />}</Loaded>
            {wide && (
              <aside className="scrollbar-thin sticky top-[calc(var(--header-h)+1px)] max-h-[calc(100dvh-var(--header-h)-1px)] self-start overflow-y-auto border-l border-line py-1 pr-2 pb-10 pl-8">
                {open ? (
                  <Account key={open} id={open} canEdit={canEdit} onClose={() => setOpen(null)} onChange={refresh} />
                ) : (
                  <Loaded state={journal}>{(list) => <Recent rows={list} canEdit={canEdit} onOpen={setOpen} />}</Loaded>
                )}
              </aside>
            )}
          </div>
        )}
        {tab === 'journal' && <Loaded state={journal}>{(list) => <Journal rows={list} initialDay={journalDay} onOpen={setOpen} />}</Loaded>}
        {tab === 'groups' && (
          <Loaded state={overview}>
            {(o) => (
              <Groups
                data={o}
                onGroup={(group) => {
                  filter.set({ q: '', group, funding: '', dorm: '' })
                  setView({ scope: 'debt', when: null })
                  setTab('accounts')
                }}
              />
            )}
          </Loaded>
        )}
      </div>

      {open && !beside && (
        <Modal open onClose={() => setOpen(null)} title={person?.fullName ?? '…'} description={person && describe(person, labels.funding[person.funding])}>
          <Account key={open} id={open} canEdit={canEdit} onClose={() => setOpen(null)} onChange={refresh} inModal />
        </Modal>
      )}
      {form === 'remind' && canEdit && <Modal open onClose={()=>setForm(null)} title={L('Напомнить о задолженности','Қарызды еске салу','Remind about debts')}>
        <p className="text-sm text-muted">{L(`Получатели: ${words.students(toRemind)} с просрочкой или сроком в ближайшие 7 дней, а также их родители, если подключены. Повторная отправка в тот же день невозможна.`,`Алушылар: ${words.students(toRemind)}, мерзімі өткен немесе 7 күн ішінде. Күніне бір рет.`,`Recipients: ${words.students(toRemind)} with overdue or next-seven-day balances, plus linked parents. Once per day.`)}</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={()=>setForm(null)}>{L('Отмена','Бас тарту','Cancel')}</Button><Button loading={busy} disabled={!toRemind} onClick={async()=>{if(await act('payRemind',undefined,L('Напоминания отправлены','Ескертулер жіберілді','Reminders sent')))setForm(null)}}>{L('Отправить','Жіберу','Send')}</Button></div>
      </Modal>}
      {form === 'charge'  && accounts.data && <ChargeForm rows={accounts.data} onClose={() => setForm(null)} onDone={refresh} />}
      {form === 'import' && <ImportForm onClose={() => setForm(null)} onDone={refresh} />}
    </div>
  )
}

