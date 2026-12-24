import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { ApprovalRow } from '@/core/db'
import { Button } from '@/components/ui/Button'
import { Field, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ApprovalBadge } from '@/features/work/ApprovalBadge'
import { Loaded, Row, Rows, Section, Stats, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'

export default function DirectorPage() {
  const L = useL()
  const { money, day } = useFormat()
  const state = useOp('summary')
  const { act, busy } = useAct(state.reload)
  const [back, setBack] = useState<ApprovalRow['kind'] | null>(null)
  const [note, setNote] = useState('')
  const name = { workload: L('Нагрузка преподавателей', 'Оқытушылар жүктемесі', 'Teachers’ workload'), timetable: L('Расписание семестра', 'Семестр кестесі', 'Semester timetable') }
  const page = { workload: '/app/workload', timetable: '/app/week' }
  return (
    <Loaded state={state}>
      {(s) => (
        <div className="space-y-5">
          <Stats items={[
            [L('Студенты', 'Студенттер', 'Students'), s.students, L(`средний балл ${s.average}`, `орташа балл ${s.average}`, `average grade ${s.average}`)],
            [L('Посещаемость', 'Қатысу', 'Attendance'), `${s.attendance}%`],
            [L('Долг по оплате', 'Төлем бойынша қарыз', 'Payments due'), money(s.debt), L(`должников: ${s.debtors}`, `қарызы барлар: ${s.debtors}`, `students: ${s.debtors}`)],
            [L('Заявки в хозчасть', 'Шаруашылық өтінімдері', 'Repair requests'), s.tickets.open, s.tickets.old ? L(`старше недели: ${s.tickets.old}`, `бір аптадан асқан: ${s.tickets.old}`, `older than a week: ${s.tickets.old}`) : L(`в среднем ${s.tickets.days} дн.`, `орташа ${s.tickets.days} күн`, `${s.tickets.days} days on average`), s.tickets.old ? 'warning' : undefined],
          ]} />
          <Section title={L('Ждёт вашего решения', 'Сіздің шешіміңізді күтуде', 'Waiting for your decision')}>
            <Rows>
              {s.approvals.map((a) => (
                <Row key={a.kind} title={<Link className="hover:text-primary" to={page[a.kind]}>{name[a.kind]}</Link>} meta={[a.byName, a.at && day(a.at), a.note].filter(Boolean).join(' · ')}>
                  <ApprovalBadge status={a.status} />
                  {a.status === 'sent' && <><Button size="sm" loading={busy} onClick={() => act('decideApproval', { kind: a.kind, ok: true }, L('Утверждено', 'Бекітілді', 'Approved'))}>{L('Утвердить', 'Бекіту', 'Approve')}</Button><Button size="sm" variant="ghost" onClick={() => { setBack(a.kind); setNote('') }}>{L('Вернуть', 'Қайтару', 'Return')}</Button></>}
                </Row>
              ))}
            </Rows>
          </Section>
          <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
            <Section title={L('Группы', 'Топтар', 'Groups')}>
              <Table min={480} head={[L('Группа', 'Топ', 'Group'), L('Куратор', 'Куратор', 'Curator'), L('Студентов', 'Студент', 'Students'), L('Балл', 'Балл', 'Average'), L('Посещаемость', 'Қатысу', 'Attendance')]}>
                {s.groups.map((g) => <tr key={g.name}><td className="font-medium">{g.name}</td><td>{g.curator ?? '—'}</td><td className="tabular">{g.students}</td><td className="tabular">{g.average}</td><td className="tabular">{g.attendance}%</td></tr>)}
              </Table>
            </Section>
            <Section title={L('Службы', 'Қызметтер', 'Services')} hint={L('Только числа: содержание записей психолога и медика закрыто', 'Тек сандар: психолог пен медик жазбаларының мазмұны жабық', 'Numbers only: the records of the psychologist and the medical office stay closed')}>
              <Rows>
                {([
                  [L('Приёмы психолога за месяц', 'Психолог қабылдаулары, айына', 'Psychologist visits this month'), s.services.psych], [L('Приёмы медпункта за месяц', 'Медпункт қабылдаулары, айына', 'Medical visits this month'), s.services.medical],
                  [L('Действующие освобождения', 'Жарамды босатулар', 'Active exemptions'), s.services.exemptions], [L('Книги на руках', 'Берілген кітаптар', 'Books on loan'), s.services.books], [L('Просроченные книги', 'Мерзімі өткен кітаптар', 'Overdue books'), s.services.overdueBooks], [L('Анкеты на проверке', 'Тексерудегі сауалнамалар', 'Forms under review'), s.services.applications],
                ] as const).map(([k, v]) => <Row key={k} title={k}><b className="tabular text-[15px]">{v}</b></Row>)}
              </Rows>
            </Section>
          </div>
          <Modal open={!!back} onClose={() => setBack(null)} title={L('Вернуть на доработку', 'Толықтыруға қайтару', 'Return for changes')} description={back ? name[back] : ''}>
            <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (back && (await act('decideApproval', { kind: back, ok: false, note }, L('Возвращено', 'Қайтарылды', 'Returned')))) setBack(null) }}>
              <Field label={L('Что исправить', 'Нені түзету керек', 'What to change')} htmlFor="dr-note"><Textarea id="dr-note" required minLength={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <Button type="submit" loading={busy}>{L('Вернуть', 'Қайтару', 'Return')}</Button>
            </form>
          </Modal>
        </div>
      )}
    </Loaded>
  )
}
