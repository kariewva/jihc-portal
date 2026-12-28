import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, CheckSquare, Megaphone, FileText, Users, Wallet, ArrowUpRight } from 'lucide-react'
import type { ApprovalRow } from '@/core/db'
import type { OpResult } from '@/core/routes'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Field, Select, Textarea } from '@/components/ui/Input'
import { sum } from '@/features/payments/kit'
import { Loaded, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'
import { useLabels } from '@/features/work/labels'
import { Modal } from '@/components/ui/Modal'
import { clock, isoDay } from '@/core/kit'
import { clockNow } from '@/utils/clock'

type Summary = OpResult<'summary'>
/** the same limit as on the attendance page of a student */
const LOW = 80
const PAGE = { workload: '/app/workload', timetable: '/app/week' }

/** Key indicators first; decisions and detailed reports are one action away. */
export default function DirectorPage() {
  const L = useL()
  const state = useOp('summary')
  const payments = useOp('payOverview')
  const events = useOp('events')
  const tickets = useOp('tickets')
  const { day } = useFormat()
  const labels = useLabels()
  const now = clockNow()
  const upcoming = events.data?.filter(e => e.date + e.time >= isoDay(now) + clock(now)).slice(0, 3)
  const open = tickets.data?.filter(t => t.status !== 'closed').sort((a,b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 3)
  return (
    <Loaded state={state}>
      {s => (
        <div className="space-y-6">
          <Figures s={s} />
          <section className="flex flex-wrap gap-2" aria-label={L('Быстрые действия','Жылдам әрекеттер','Quick actions')}>
            <a href="#director-decisions" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:text-primary"><CheckSquare className="size-4 text-primary" />{L('Утвердить документы','Құжаттарды бекіту','Approve documents')}</a>
            {[
              {to:'/app/announcements?new=1', icon:Megaphone, label:L('Объявление','Хабарландыру','Announcement')},
              {to:'/app/reports', icon:FileText, label:L('Создать отчёт','Есеп жасау','Create report')},
              {to:'/app/payments', icon:Wallet, label:L('Финансовая сводка','Қаржы есебі','Financial summary')},
            ].map(({to,icon:Icon,label}) => <Link key={to} to={to} className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:text-primary"><Icon className="size-4 text-primary" />{label}</Link>)}
            <a href="#director-groups" className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:text-primary"><Users className="size-4 text-primary" />{L('Показатели группы','Топ көрсеткіштері','Group indicators')}</a>
          </section>
          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-xl border border-line bg-white p-5">
              <Heading>{L('Успеваемость по курсам','Курстар бойынша үлгерім','Performance by course')}</Heading>
              <div className="space-y-4">
                {s.courses.map(c => <div key={c.course}>
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{L(`${c.course} курс`,`${c.course}-курс`,`Year ${c.course}`)} <span className="font-normal text-muted">· {L(`${c.students} студ.`,`${c.students} студ.`,`${c.students} students`)}</span></span>
                    <span className="tabular font-semibold">{c.average}/100</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-light" aria-hidden><div className="h-full rounded-full bg-primary" style={{width: `${c.average}%`}} /></div>
                  <p className="mt-1 text-xs text-muted">{L(`Ниже 70: ${c.lowGrades}`,`70-тен төмен: ${c.lowGrades}`,`Below 70: ${c.lowGrades}`)}</p>
                </div>)}
                {!s.courses.length && <p className="text-sm text-muted">{L('Нет данных','Дерек жоқ','No data')}</p>}
              </div>
            </section>
            <section className="rounded-xl border border-line bg-white p-5">
              <Heading>{L('Финансы','Қаржы','Finances')}</Heading>
              <Loaded state={payments}>{p => <div className="space-y-4">
                <div className="flex flex-wrap justify-between gap-3"><div><p className="text-sm text-muted">{L('Поступления за месяц','Айлық түсімдер','Received this month')}</p><p className="text-xl font-semibold tabular">{sum(p.receivedMonth)} ₸</p></div><div><p className="text-sm text-muted">{L('Просрочили оплату','Төлемі кешіккендер','Overdue accounts')}</p><p className="text-xl font-semibold tabular">{p.overdue}</p></div></div>
                {p.kinds.map(k => <div key={k.kind}>
                  <div className="flex flex-wrap justify-between gap-1 text-sm"><span>{labels.charge[k.kind]}</span><span className="tabular text-muted">{L('Долг','Қарыз','Due')}: {sum(k.left)} ₸</span></div>
                  <div className="mt-1 h-2.5 rounded-full bg-light" aria-hidden><div className="h-full rounded-full bg-primary" style={{width:`${Math.max(0,Math.min(100,(k.charged-k.left)/k.charged*100))}%`}} /></div>
                  <p className="mt-1 text-xs text-muted">{L('Оплачено','Төленді','Paid')}: {sum(k.charged-k.left)} / {sum(k.charged)} ₸</p>
                </div>)}
                <Link className="inline-flex items-center gap-1 text-sm font-medium text-primary" to="/app/payments">{L('Все платежи','Барлық төлемдер','All payments')} <ArrowUpRight className="size-3.5" /></Link>
              </div>}</Loaded>
            </section>
          </div>
          <div id="director-decisions" className="scroll-mt-20 rounded-xl border border-line bg-white p-5"><Decisions list={s.approvals} onDone={state.reload} /></div>
          <Groups groups={s.groups} failed={!!payments.error} debts={payments.data && new Map(payments.data.groups.map(g => [g.group, g.debt]))} />
          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-xl border border-line bg-white p-5">
              <Heading>{L('Важные заявки и проблемы','Маңызды өтінімдер мен мәселелер','Important requests and issues')}</Heading>
              <p className="mb-3 text-sm text-muted">{L(`Открыто: ${s.tickets.open} · старше недели: ${s.tickets.old}`,`Ашық: ${s.tickets.open} · аптадан асқан: ${s.tickets.old}`,`Open: ${s.tickets.open} · older than a week: ${s.tickets.old}`)}</p>
              <Loaded state={tickets}>{() => <div className="divide-y divide-line-soft">{open?.map(t => <div key={t.id} className="py-2.5"><p className="font-medium text-sm">{t.title}</p><p className="text-xs text-muted">{t.room} · {day(t.createdAt)} · {labels.ticket[t.status][0]}</p></div>)}{!open?.length && <p className="text-sm text-muted">{L('Открытых заявок нет','Ашық өтінім жоқ','No open requests')}</p>}</div>}</Loaded>
              <Link to="/app/tickets" className="mt-3 inline-block text-sm font-medium text-primary">{L('Все заявки','Барлық өтінімдер','All requests')}</Link>
            </section>
            <section className="rounded-xl border border-line bg-white p-5">
              <Heading>{L('Ближайшие мероприятия','Алдағы іс-шаралар','Upcoming events')}</Heading>
              <Loaded state={events}>{() => <div className="divide-y divide-line-soft">{upcoming?.map(e => <div key={e.id} className="py-2.5"><p className="text-xs font-medium text-primary">{day(e.date)} · {e.time}</p><p className="text-sm font-medium">{e.title}</p><p className="text-xs text-muted">{e.place}</p></div>)}{!upcoming?.length && <p className="text-sm text-muted">{L('Ближайших мероприятий нет','Алдағы іс-шаралар жоқ','No upcoming events')}</p>}</div>}</Loaded>
              <Link to="/app/events" className="mt-3 inline-block text-sm font-medium text-primary">{L('Все мероприятия','Барлық іс-шаралар','All events')}</Link>
            </section>
          </div>
          <section className="rounded-xl border border-line bg-white p-5">
            <Heading>{L('Сводки подразделений','Бөлімдер есептері','Department summaries')}</Heading>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                [L('Приёмная комиссия: анкеты на проверке','Қабылдау комиссиясы: тексерудегі сауалнамалар','Admissions: forms under review'),s.services.applications,''],
                [L('Библиотека: просроченные книги','Кітапхана: кешіктірілген кітаптар','Library: overdue books'),s.services.overdueBooks,'/app/reports?dataset=library'],
                [L('Библиотека: книги на руках','Кітапхана: берілген кітаптар','Library: books on loan'),s.services.books,''],
                [L('Действующие освобождения','Жарамды босатулар','Active exemptions'),s.services.exemptions,''],
                [L('Психолог: приёмы за месяц','Психолог: айлық қабылдау','Psychologist: visits this month'),s.services.psych,''],
                [L('Медпункт: приёмы за месяц','Медпункт: айлық қабылдау','Medical office: visits this month'),s.services.medical,''],
              ].map(([name,n,to]) => <div key={name} className="flex items-center justify-between gap-3 border-b border-line-soft py-2 text-sm">{to ? <Link to={String(to)} className="hover:text-primary">{name}</Link> : <span>{name}</span>}<strong className="tabular">{n}</strong></div>)}
            </div>
            <p className="mt-3 text-xs text-muted">{L('Медицина и психолог: только суммарные показатели, без личных записей.','Медицина мен психолог: жеке жазбаларсыз жалпы көрсеткіштер.','Medical and psychology: aggregate counts only, no personal records.')}</p>
          </section>
        </div>
      )}
    </Loaded>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 text-base font-semibold">{children}</h2>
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
          <li key={a.kind} className="border-b border-line pt-3 pb-3 not-first:pt-3">
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
              <div>
                <h3 className="text-lg leading-tight font-semibold">{name[a.kind]}</h3>
                <p className="mt-2 text-[14px] text-muted">
                  {L(`Отправлено ${day(a.at)}: ${a.byName}`, `Жіберілді, ${day(a.at)}: ${a.byName}`, `Sent ${day(a.at)} by ${a.byName}`)}
                </p>
              </div>
              {back !== a.kind && (
                <div className="flex flex-wrap gap-2">
                  <Button
                   
                   
                    loading={busy}
                    onClick={() => act('decideApproval', { kind: a.kind, ok: true }, L('Утверждено', 'Бекітілді', 'Approved'))}
                  >
                    {L('Утвердить', 'Бекіту', 'Approve')}
                  </Button>
                  <Button
                    variant="outline"
                   
                    disabled={busy}
                    onClick={() => {
                      setBack(a.kind)
                      setNote('')
                    }}
                  >
                    {L('Вернуть', 'Қайтару', 'Return')}
                  </Button>
                  <ButtonLink to={PAGE[a.kind]} variant="outline">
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
                   
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </Field>
                <div className="flex gap-2">
                  <Button type="submit" loading={busy} disabled={note.trim().length < 3}>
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
    {name:L('Средний балл','Орташа балл','Average grade'),value:`${s.average}/100`,note:L(`Посещаемость: ${s.attendance}%`,`Қатысу: ${s.attendance}%`,`Attendance: ${s.attendance}%`)},
    {name:L('Студенты ниже 70','70-тен төмен студенттер','Students below 70'),value:s.lowGrades,note:L('Требуют внимания','Назар аудару қажет','Need attention'),to:'/app/reports?dataset=grades',warn:s.lowGrades>0},
    {name:L('Студенты','Студенттер','Students'),value:s.students,note:L(`Групп: ${s.groups.length}`,`Топтар: ${s.groups.length}`,`Groups: ${s.groups.length}`)},
    {name:L('Долг по оплате','Төлем бойынша қарыз','Payments due'),value:<span className="break-words">{sum(s.debt)} ₸</span>,note:L(`Должников: ${s.debtors}`,`Қарызы барлар: ${s.debtors}`,`Students who owe: ${s.debtors}`),to:'/app/payments'},
  ]
  return (
    <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map((i) => {
        const body = (
          <>
            <span className="block text-[14px] text-muted">{i.name}</span>
            <span className="tabular mt-1 block text-[24px] leading-tight font-semibold tracking-[-0.02em] sm:text-[26px]">{i.value}</span>
            <span className={cn('mt-1 block text-[14px]', i.warn ? 'font-medium text-warning' : 'text-muted')}>{i.note}</span>
          </>
        )
        return (
          <li key={i.name} className="min-w-0 rounded-xl border border-line bg-white p-4">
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

type Sort = 'attendance' | 'average' | 'debt' | 'lowGrades'
/** Groups that need attention stand first; a column heading changes what counts */
function Groups({ groups, debts, failed }: { groups: Summary['groups']; failed: boolean; debts?: Map<string, number> }) {
  const L = useL()
  const [by, setBy] = useState<Sort>('attendance')
  const [course, setCourse] = useState('all')
  const [selected, setSelected] = useState<string | null>(null)
  const current = groups.find(g => g.id === selected)
  const debt = (name: string) => debts?.get(name) ?? 0
  const rows = groups.filter(g => course === 'all' || String(g.course) === course).sort((a, b) => (by === 'debt' ? debt(b.name) - debt(a.name) : by === 'lowGrades' ? b.lowGrades - a.lowGrades : a[by] - b[by]))
  const head = (key: Sort, label: string, className?: string) => (
    <th aria-sort={by === key ? ((key === 'debt' || key === 'lowGrades') ? 'descending' : 'ascending') : 'none'} className={cn('p-0 pb-1 font-normal', className)}>
      <button
        onClick={() => setBy(key)}
        className={cn('inline-flex h-9 items-center gap-1 rounded-[6px] text-[13px] hover:text-ink', by === key ? 'font-semibold text-ink' : 'text-muted')}
      >
        {label}
        <ArrowDown className={cn('size-3.5', by !== key && 'hidden', key !== 'debt' && key !== 'lowGrades' && 'rotate-180')} />
      </button>
    </th>
  )
  return (
    <section id="director-groups" className="scroll-mt-20 rounded-xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Heading>{L('Статистика групп', 'Топтар статистикасы', 'Group statistics')}</Heading>
        <Select aria-label={L('Курс','Курс','Year')} className="w-36" value={course} onChange={e=>setCourse(e.target.value)}>
          <option value="all">{L('Все курсы','Барлық курстар','All years')}</option>
          {[...new Set(groups.map(g=>g.course))].sort((a,b)=>a-b).map(c=><option key={c} value={c}>{L(`${c} курс`,`${c}-курс`,`Year ${c}`)}</option>)}
        </Select>
      </div>
      <div className="overflow-x-auto">
      <table className="w-full min-w-[500px] text-[14px]">
        <thead>
          <tr className="border-b border-line">
            <th className="pb-1 text-left text-[13px] font-normal text-muted">
              {L('Группа', 'Топ', 'Group')}
              <span className="max-sm:hidden">{L(' и куратор', ' және куратор', ' and curator')}</span>
            </th>
            {head('attendance', L('Посещаемость', 'Қатысу', 'Attendance'), 'text-left max-sm:text-right sm:w-[36%]')}
            {head('average', L('Балл', 'Балл', 'Grade'), 'pl-3 text-right')}
            {head('lowGrades', L('Ниже 70', '70-тен төмен', 'Below 70'), 'pl-3 text-right')}
            {head('debt', L('Долг, ₸', 'Қарыз, ₸', 'Due, ₸'), 'pl-3 text-right')}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">
          {rows.map((g) => {
            const low = g.attendance < LOW
            return (
              <tr key={g.name}>
                <td className="py-3 pr-3">
                  <button onClick={()=>setSelected(g.id)} className="block font-semibold text-primary hover:underline">{g.name}</button>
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
                <td className={cn("tabular py-3 pl-3 text-right",g.lowGrades>0 && "text-warning")}>{g.lowGrades}</td>
                <td className="tabular py-3 pl-3 text-right whitespace-nowrap">
                  {debts ? debt(g.name) ? sum(debt(g.name)) : <span className="text-muted">0</span> : failed ? '—' : '…'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table></div>
      <Modal open={!!current} onClose={()=>setSelected(null)} title={current?.name ?? ''}>
        {current && <div className="space-y-4">
          <p className="text-sm text-muted">{L('Куратор','Куратор','Curator')}: {current.curator ?? '—'}</p>
          <dl className="divide-y divide-line-soft">
            {[[L('Студенты','Студенттер','Students'),current.students],[L('Средний балл','Орташа балл','Average grade'),current.average],[L('Ниже 70','70-тен төмен','Below 70'),current.lowGrades],[L('Посещаемость','Қатысу','Attendance'),`${current.attendance}%`],[L('Долг','Қарыз','Due'),debts ? `${sum(debt(current.name))} ₸` : '—']].map(([label,value]) => <div key={label} className="flex justify-between gap-3 py-2 text-sm"><dt>{label}</dt><dd className="font-semibold tabular">{value}</dd></div>)}
          </dl>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to={`/app/reports?dataset=grades&group=${encodeURIComponent(current.id)}`}>{L('Отчёт ниже 70','70-тен төмен есеп','Below 70 report')}</ButtonLink>
            <ButtonLink variant="outline" to={`/app/reports?dataset=attendance&group=${encodeURIComponent(current.id)}`}>{L('Пропуски','Сабақ босату','Absences')}</ButtonLink>
            <ButtonLink variant="outline" to={`/app/reports?dataset=payments&group=${encodeURIComponent(current.id)}`}>{L('Долги','Қарыздар','Debts')}</ButtonLink>
          </div>
        </div>}
      </Modal>
      {rows.some((g) => g.attendance < LOW) && (
        <p className="mt-3 text-[13px] text-muted">
          {L(`Оранжевым отмечена посещаемость ниже ${LOW}%.`, `${LOW}%-дан төмен қатысу қызғылт сары түспен белгіленген.`, `Attendance below ${LOW}% is marked in orange.`)}
        </p>
      )}
    </section>
  )
}

