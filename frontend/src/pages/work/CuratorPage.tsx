import { useState } from 'react'
import CuratorOverview from './CuratorOverview'
import { Search } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useExcuseStatus } from '@/features/work/ExcuseForm'
import { useLabels } from '@/features/work/labels'
import { FileLink, Loaded, Row, Rows, Section, Stats, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'

export default function CuratorPage() {
  const L = useL()
  const labels = useLabels()
  const excuse = useExcuseStatus()
  const { day } = useFormat()
  const group = useOp('curatorGroup')
  const excuses = useOp('excuses', {})
  const appeals = useOp('appeals')
  const { act, busy } = useAct(excuses.reload, appeals.reload)
  const [tab, setTab] = useState<'overview' | 'group' | 'appeals' | 'excuses'>('overview')
  const [q, setQ] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [sorting,setSorting] = useState('name')
  const [risk, setRisk] = useState(false)
  const [answer, setAnswer] = useState<{ id: string; body: string } | null>(null)
  const [reply, setReply] = useState('')
  const waiting = { appeals: appeals.data?.filter((a) => a.status === 'new').length, excuses: excuses.data?.filter((e) => e.status === 'pending').length }
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'overview', label: L('Обзор', 'Шолу', 'Overview') }, { value: 'group', label: L('Студенты', 'Студенттер', 'Students') }, { value: 'appeals', label: L('Обращения', 'Өтініштер', 'Requests'), count: waiting.appeals || undefined }, { value: 'excuses', label: L('Причины пропусков', 'Босату себептері', 'Absences'), count: waiting.excuses || undefined },
      ]} />
      {tab === 'overview' && <Loaded state={group}>{rows=><CuratorOverview rows={rows} appeals={appeals} selectedGroup={selectedGroup} onGroup={setSelectedGroup} openStudents={()=>setTab('group')} openAppeals={()=>setTab('appeals')}/>}</Loaded>}
      {tab === 'group' && (
        <Loaded state={group}>
          {(rows) => {
            const atRisk = (r: (typeof rows)[number]) => r.attention || r.average < 70 || r.attendanceRate < 85 || r.pay === 'overdue'
            const scoped = rows.filter(r=>!selectedGroup||r.groupName===selectedGroup)
            const shown = scoped.filter((r) => r.fullName.toLowerCase().includes(q.trim().toLowerCase()) && (!risk || atRisk(r))).sort((a,b)=>sorting==='average'?a.average-b.average:sorting==='attendance'?a.attendanceRate-b.attendanceRate:a.fullName.localeCompare(b.fullName))
            return (
              <Section title={L('Мои группы', 'Менің топтарым', 'My groups')}>
                <Stats items={[
                  [L('Студенты','Студенттер','Students'),scoped.length],
                  [L('Ниже 70','70-тен төмен','Below 70'),scoped.filter(r=>r.average>0&&r.average<70).length],
                  [L('Посещаемость ниже 85%','Қатысу 85%-дан төмен','Attendance below 85%'),scoped.filter(r=>r.attendanceRate<85).length],
                  [L('Требуют внимания','Назар қажет','Need attention'),scoped.filter(atRisk).length],
                ]}/>
                <div className="my-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div className="w-full sm:w-44"><Select aria-label={L('Группа','Топ','Group')} value={selectedGroup} onChange={e=>setSelectedGroup(e.target.value)}><option value="">{L('Все группы','Барлық топтар','All groups')}</option>{[...new Set(rows.map(r=>r.groupName))].map(g=><option key={g}>{g}</option>)}</Select></div>
                  <div className="w-full sm:w-48"><Select aria-label={L('Сортировка','Сұрыптау','Sort')} value={sorting} onChange={e=>setSorting(e.target.value)}><option value="name">{L('По имени','Аты бойынша','Name')}</option><option value="average">{L('По успеваемости','Үлгерім бойынша','Average')}</option><option value="attendance">{L('По посещаемости','Қатысу бойынша','Attendance')}</option></Select></div>
                  <div className="w-full max-w-md"><Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={L('Найти студента', 'Студентті табу', 'Find a student')} aria-label={L('Найти студента', 'Студентті табу', 'Find a student')} /></div>
                  <Checkbox checked={risk} onChange={setRisk} label={L('Только те, кому нужна помощь', 'Тек көмек қажет жандар', 'Only those who need help')} />
                </div>
                <Table min={620} head={[L('Студент', 'Студент', 'Student'), L('Балл', 'Балл', 'Average'), L('Посещаемость', 'Қатысу', 'Attendance'), L('Оплата', 'Төлем', 'Payment'), L('Родитель', 'Ата-ана', 'Parent')]}>
                  {shown.map((r) => (
                    <tr key={r.studentId}>
                      <td className="font-medium">{r.fullName}<p className="text-[14px] font-normal text-muted">{r.phone}</p><div className="flex flex-col gap-1">{r.attention && <Badge tone="warning">{L('Нужно внимание', 'Назар аудару керек', 'Needs attention')}</Badge>}{r.exemptUntil && <Badge>{L(`Освобождение до ${day(r.exemptUntil)}`, `${day(r.exemptUntil)} дейін босатылған`, `Exempt until ${day(r.exemptUntil)}`)}</Badge>}</div></td>
                      <td className={r.average < 70 ? 'tabular font-semibold text-error' : 'tabular'}>{r.average || '—'}</td>
                      <td className={r.attendanceRate < 85 ? 'tabular font-semibold text-error' : 'tabular'}>{r.attendanceRate}%</td>
                      <td>{r.pay === 'overdue' ? <Badge tone="error">{labels.pay[r.pay][0]}</Badge> : <span className={r.pay === 'paid' ? 'text-muted' : undefined}>{labels.pay[r.pay][0]}</span>}</td>
                      <td>{r.parentName}<p className="text-[14px] text-muted">{r.parentPhone}</p></td>
                    </tr>
                  ))}
                </Table>
                {!shown.length&&<p className="py-4 text-muted text-sm">{L('Ничего не найдено','Ештеңе табылмады','No matching students')}</p>}
              </Section>
            )
          }}
        </Loaded>
      )}
      {tab === 'appeals' && (
        <Section title={L('Обращения студентов', 'Студенттердің өтініштері', 'Requests from students')}>
          {!!group.data&&<div className="mb-3 max-w-xs"><Select aria-label={L('Группа','Топ','Group')} value={selectedGroup} onChange={e=>setSelectedGroup(e.target.value)}><option value="">{L('Все группы','Барлық топтар','All groups')}</option>{[...new Set(group.data.map(r=>r.groupName))].map(g=><option key={g}>{g}</option>)}</Select></div>}
          <Loaded state={appeals} empty={L('Обращений нет', 'Өтініштер жоқ', 'No requests')}>
            {(rows) => (
              <Rows>
                {rows.filter(a=>!selectedGroup||group.data?.some(r=>r.groupName===selectedGroup&&r.studentId===a.studentId)).map((a) => (
                  <Row key={a.id} title={a.body} meta={<>{[a.fullName, a.room, day(a.createdAt)].filter(Boolean).join(' · ')}{a.answer && <span className="mt-1 block">{L('Ответ: ', 'Жауап: ', 'Answer: ')}{a.answer}</span>}</>}>
                    {a.status === 'new' ? (
                      <>
                        <Button size="sm" onClick={() => { setAnswer(a); setReply('') }}>{L('Ответить', 'Жауап беру', 'Answer')}</Button>
                        <Button size="sm" variant="outline" loading={busy} onClick={() => act('forwardAppeal', { id: a.id }, L('Передано в хозчасть', 'Шаруашылық бөліміне берілді', 'Sent to facilities'))}>{L('В хозчасть', 'Шаруашылық бөліміне', 'To facilities')}</Button>
                      </>
                    ) : <Badge tone={a.ticketStatus ? labels.ticket[a.ticketStatus][1] : 'success'}>{a.ticketStatus ? L(`Хозчасть: ${labels.ticket[a.ticketStatus][0]}`, `Шаруашылық: ${labels.ticket[a.ticketStatus][0]}`, `Facilities: ${labels.ticket[a.ticketStatus][0]}`) : L('Отвечено', 'Жауап берілді', 'Answered')}</Badge>}
                  </Row>
                ))}
                {selectedGroup&&!rows.some(a=>group.data?.some(r=>r.groupName===selectedGroup&&r.studentId===a.studentId))&&<p className="py-4 text-sm text-muted">{L('Обращений группы нет','Топ өтініштері жоқ','No requests from this group')}</p>}
              </Rows>
            )}
          </Loaded>
        </Section>
      )}
      {tab === 'excuses' && (
        <Section title={L('Причины пропусков', 'Сабақ босату себептері', 'Reasons for absences')}>
          <Loaded state={excuses} empty={L('Заявлений нет', 'Өтініштер жоқ', 'Nothing here')}>
            {(rows) => (
              <Rows>
                {rows.map((e) => (
                  <Row key={e.id} title={e.fullName} meta={`${e.from === e.to ? day(e.from) : `${day(e.from)} – ${day(e.to)}`} · ${e.reason}`}>
                    {e.fileId && <FileLink id={e.fileId} label={L('Справка', 'Анықтама', 'Note')} />}
                    {e.status === 'pending' ? (
                      <>
                        <Button size="sm" loading={busy} onClick={() => act('decideExcuse', { id: e.id, ok: true }, L('Принято', 'Қабылданды', 'Accepted'))}>{L('Уважительная', 'Дәлелді', 'Accept')}</Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('decideExcuse', { id: e.id, ok: false }, L('Не принято', 'Қабылданбады', 'Not accepted'))}>{L('Не принимаю', 'Қабылдамаймын', 'Do not accept')}</Button>
                      </>
                    ) : <Badge tone={excuse[e.status][1]}>{excuse[e.status][0]}</Badge>}
                  </Row>
                ))}
              </Rows>
            )}
          </Loaded>
        </Section>
      )}
      <Modal open={!!answer} onClose={() => setAnswer(null)} title={L('Ответ студенту', 'Студентке жауап', 'Answer the student')} description={answer?.body}>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (answer && (await act('answerAppeal', { id: answer.id, answer: reply }, L('Ответ отправлен', 'Жауап жіберілді', 'Answer sent')))) setAnswer(null) }}>
          <Field label={L('Ответ', 'Жауап', 'Answer')} htmlFor="cu-reply"><Textarea id="cu-reply" required value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
          <Button type="submit" loading={busy}>{L('Отправить', 'Жіберу', 'Send')}</Button>
        </form>
      </Modal>
    </div>
  )
}
