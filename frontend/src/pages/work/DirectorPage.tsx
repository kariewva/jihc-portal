import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown } from 'lucide-react'
import type { ApprovalRow } from '@/core/db'
import type { OpResult } from '@/core/routes'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Field, Textarea } from '@/components/ui/Input'
import { sum } from '@/features/payments/kit'
import { Loaded, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'

type Summary = OpResult<'summary'>
/** the same limit as on the attendance page of a student */
const LOW = 80
const PAGE = { workload: '/app/workload', timetable: '/app/week' }

/** The director's morning: first what waits for a decision, then how the college is doing */
export default function DirectorPage() {
  const L = useL()
  const state = useOp('summary')
  const payments = useOp('payOverview')
  return (
    <div className="plain-page">
      <Loaded state={state}>
        {(s) => (
          <>
            <Decisions list={s.approvals} onDone={state.reload} />
            <Figures s={s} />
            <div className="mt-12 grid gap-x-14 gap-y-12 xl:grid-cols-[minmax(0,1fr)_360px]">
              <Groups groups={s.groups} failed={!!payments.error} debts={payments.data && new Map(payments.data.groups.map((g) => [g.group, g.debt]))} />
              <section>
                <Heading>{L('Службы', 'Қызметтер', 'Services')}</Heading>
                <dl className="divide-y divide-line-soft">
                  {(
                    [
                      [L('Анкеты на проверке', 'Тексерудегі сауалнамалар', 'Forms under review'), s.services.applications],
                      [L('Просроченные книги', 'Мерзімі өткен кітаптар', 'Overdue books'), s.services.overdueBooks],
                      [L('Книги на руках', 'Берілген кітаптар', 'Books on loan'), s.services.books],
                      [L('Действующие освобождения', 'Жарамды босатулар', 'Active exemptions'), s.services.exemptions],
                      [L('Приёмы психолога за месяц', 'Психолог қабылдаулары, айына', 'Psychologist visits this month'), s.services.psych],
                      [L('Приёмы медпункта за месяц', 'Медпункт қабылдаулары, айына', 'Medical visits this month'), s.services.medical],
                    ] as const
                  ).map(([name, n]) => (
                    <div key={name} className="flex items-baseline justify-between gap-4 py-2.5 text-[15px]">
                      <dt>{name}</dt>
                      <dd className={cn('tabular font-semibold', !n && 'font-normal text-muted')}>{n}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-[13px] text-muted">
                  {L(
                    'Записи психолога и медика закрыты, здесь только их число.',
                    'Психолог пен медик жазбалары жабық, мұнда тек саны.',
                    'The records of the psychologist and the medical office are closed; only their number is shown.',
                  )}
                </p>
              </section>
            </div>
          </>
        )}
      </Loaded>
    </div>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="border-b border-ink pb-2 text-[14px] font-semibold">{children}</h2>
}

function Decisions({ list, onDone }: { list: ApprovalRow[]; onDone: () => void }) {
  const L = useL()
  const { day } = useFormat()
  const { act, busy } = useAct(onDone)
  const [back, setBack] = useState<ApprovalRow['kind'] | null>(null)
  const [note, setNote] = useState('')
  const name = {
    workload: L('Нагрузка преподавателей', 'Оқытушылар жүктемесі', 'Teachers’ workload'),
    timetable: L('Расписание семестра', 'Семестр кестесі', 'Semester timetable'),
  }
  const waiting = list.filter((a) => a.status === 'sent')
  const rest = list.filter((a) => a.status !== 'sent')
  const said = (a: ApprovalRow) =>
    a.status === 'approved'
      ? L(`утверждено ${day(a.at)}`, `бекітілді, ${day(a.at)}`, `approved ${day(a.at)}`)
      : a.status === 'returned'
        ? L(`вы вернули ${day(a.at)}: ${a.note}`, `қайтардыңыз, ${day(a.at)}: ${a.note}`, `you returned it ${day(a.at)}: ${a.note}`)
        : L('завуч ещё не отправил', 'директордың орынбасары әлі жіберген жоқ', 'not sent by the deputy yet')
  return (
    <section>
      <h2 className="text-[15px] text-muted">
        {waiting.length
          ? L('Ждёт вашего решения', 'Сіздің шешіміңізді күтуде', 'Waiting for your decision')
          : L('Сейчас ничего не ждёт вашего решения', 'Қазір шешіміңізді күтіп тұрған ештеңе жоқ', 'Nothing is waiting for your decision')}
      </h2>
      <ul>
        {waiting.map((a) => (
          <li key={a.kind} className="border-b border-line pt-2 pb-6 not-first:pt-6">
            <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
              <div>
                <h3 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">{name[a.kind]}</h3>
                <p className="mt-2 text-[14px] text-muted">
                  {L(`Отправлено ${day(a.at)}: ${a.byName}`, `Жіберілді, ${day(a.at)}: ${a.byName}`, `Sent ${day(a.at)} by ${a.byName}`)}
                </p>
              </div>
              {back !== a.kind && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="solid"
                    className="rounded-[10px]"
                    loading={busy}
                    onClick={() => act('decideApproval', { kind: a.kind, ok: true }, L('Утверждено', 'Бекітілді', 'Approved'))}
                  >
                    {L('Утвердить', 'Бекіту', 'Approve')}
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-[10px] border-[#c3cddb]"
                    disabled={busy}
                    onClick={() => {
                      setBack(a.kind)
                      setNote('')
                    }}
                  >
                    {L('Вернуть', 'Қайтару', 'Return')}
                  </Button>
                  <ButtonLink to={PAGE[a.kind]} variant="outline" className="rounded-[10px] border-[#c3cddb]">
                    {L('Посмотреть', 'Қарау', 'Open')}
                  </ButtonLink>
                </div>
              )}
            </div>
            {back === a.kind && (
              <form
                className="mt-5 max-w-2xl space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (await act('decideApproval', { kind: a.kind, ok: false, note }, L('Возвращено', 'Қайтарылды', 'Returned'))) setBack(null)
                }}
              >
                <Field label={L('Что исправить', 'Нені түзету керек', 'What to change')} htmlFor="dr-note">
                  <Textarea
                    id="dr-note"
                    autoFocus
                    required
                    minLength={3}
                    maxLength={500}
                    className="rounded-[10px] border-[#c3cddb]"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </Field>
                <div className="flex gap-2">
                  <Button type="submit" variant="solid" className="rounded-[10px]" loading={busy} disabled={note.trim().length < 3}>
                    {L('Вернуть на доработку', 'Толықтыруға қайтару', 'Return for changes')}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setBack(null)}>
                    {L('Отмена', 'Бас тарту', 'Cancel')}
                  </Button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
      {rest.map((a) => (
        <p key={a.kind} className="mt-3 text-[14px] wrap-anywhere text-muted">
          <Link to={PAGE[a.kind]} className="font-medium text-ink underline decoration-line underline-offset-4 hover:text-primary">
            {name[a.kind]}
          </Link>
          : {said(a)}
        </p>
      ))}
    </section>
  )
}

function Figures({ s }: { s: Summary }) {
  const L = useL()
  const items: { name: string; value: ReactNode; note: string; to?: string; warn?: boolean }[] = [
    { name: L('Студенты', 'Студенттер', 'Students'), value: s.students, note: L(`средний балл ${s.average}`, `орташа балл ${s.average}`, `average grade ${s.average}`) },
    { name: L('Посещаемость', 'Қатысу', 'Attendance'), value: `${s.attendance}%`, note: L('в среднем по колледжу', 'колледж бойынша орташа', 'average for the college') },
    {
      name: L('Долг по оплате', 'Төлем бойынша қарыз', 'Payments due'),
      value: <span className="whitespace-nowrap">{sum(s.debt)} ₸</span>,
      note: L(`должников: ${s.debtors}`, `қарызы барлар: ${s.debtors}`, `students who owe: ${s.debtors}`),
      to: '/app/payments',
    },
    {
      name: L('Заявки в хозчасть', 'Шаруашылық өтінімдері', 'Repair requests'),
      value: s.tickets.open,
      note: s.tickets.old
        ? L(`старше недели: ${s.tickets.old}`, `бір аптадан асқан: ${s.tickets.old}`, `older than a week: ${s.tickets.old}`)
        : L(`в среднем ${s.tickets.days} дн.`, `орташа ${s.tickets.days} күн`, `${s.tickets.days} days on average`),
      to: '/app/tickets',
      warn: s.tickets.old > 0,
    },
  ]
  return (
    <ul className="mt-9 grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-[auto_auto_auto_auto] lg:justify-between">
      {items.map((i) => {
        const body = (
          <>
            <span className="block text-[14px] text-muted">{i.name}</span>
            <span className="tabular mt-1 block text-[24px] leading-tight font-semibold tracking-[-0.02em] sm:text-[30px]">{i.value}</span>
            <span className={cn('mt-1 block text-[14px]', i.warn ? 'font-medium text-warning' : 'text-muted')}>{i.note}</span>
          </>
        )
        return (
          <li key={i.name}>
            {i.to ? (
              <Link to={i.to} className="-m-2 block rounded-[8px] p-2 hover:bg-line-soft">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        )
      })}
    </ul>
  )
}

type Sort = 'attendance' | 'average' | 'debt'
/** Groups that need attention stand first; a column heading changes what counts */
function Groups({ groups, debts, failed }: { groups: Summary['groups']; failed: boolean; debts?: Map<string, number> }) {
  const L = useL()
  const [by, setBy] = useState<Sort>('attendance')
  const debt = (name: string) => debts?.get(name) ?? 0
  const rows = [...groups].sort((a, b) => (by === 'debt' ? debt(b.name) - debt(a.name) : a[by] - b[by]))
  const head = (key: Sort, label: string, className?: string) => (
    <th aria-sort={by === key ? (key === 'debt' ? 'descending' : 'ascending') : 'none'} className={cn('p-0 pb-1 font-normal', className)}>
      <button
        onClick={() => setBy(key)}
        className={cn('inline-flex h-9 items-center gap-1 rounded-[6px] text-[13px] hover:text-ink', by === key ? 'font-semibold text-ink' : 'text-muted')}
      >
        {label}
        <ArrowDown className={cn('size-3.5', by !== key && 'hidden', key !== 'debt' && 'rotate-180')} />
      </button>
    </th>
  )
  return (
    <section>
      <Heading>{L('Группы', 'Топтар', 'Groups')}</Heading>
      <table className="w-full text-[15px]">
        <thead>
          <tr className="border-b border-line">
            <th className="pb-1 text-left text-[13px] font-normal text-muted">
              {L('Группа', 'Топ', 'Group')}
              <span className="max-sm:hidden">{L(' и куратор', ' және куратор', ' and curator')}</span>
            </th>
            {head('attendance', L('Посещаемость', 'Қатысу', 'Attendance'), 'text-left max-sm:text-right sm:w-[36%]')}
            {head('average', L('Балл', 'Балл', 'Grade'), 'pl-3 text-right')}
            {head('debt', L('Долг, ₸', 'Қарыз, ₸', 'Due, ₸'), 'pl-3 text-right')}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {rows.map((g) => {
            const low = g.attendance < LOW
            return (
              <tr key={g.name}>
                <td className="py-3 pr-3">
                  <span className="block font-semibold">{g.name}</span>
                  <span className="block text-[13px] text-muted">{g.curator ?? L('Куратора нет', 'Куратор жоқ', 'No curator')}</span>
                </td>
                <td className="py-3 max-sm:text-right">
                  <span className="flex items-center gap-3 max-sm:justify-end">
                    <span className="h-3 flex-1 overflow-hidden rounded-[4px] bg-light max-sm:hidden" aria-hidden>
                      <span className={cn('block h-full', low ? 'bg-warning' : 'bg-primary')} style={{ width: `${g.attendance}%` }} />
                    </span>
                    <span className={cn('tabular w-11 text-right font-semibold', low && 'text-warning')}>{g.attendance}%</span>
                  </span>
                </td>
                <td className="tabular py-3 pl-3 text-right">{g.average}</td>
                <td className="tabular py-3 pl-3 text-right whitespace-nowrap">
                  {debts ? debt(g.name) ? sum(debt(g.name)) : <span className="text-muted">0</span> : failed ? '—' : '…'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {rows.some((g) => g.attendance < LOW) && (
        <p className="mt-3 text-[13px] text-muted">
          {L(`Оранжевым отмечена посещаемость ниже ${LOW}%.`, `${LOW}%-дан төмен қатысу қызғылт сары түспен белгіленген.`, `Attendance below ${LOW}% is marked in orange.`)}
        </p>
      )}
    </section>
  )
}
