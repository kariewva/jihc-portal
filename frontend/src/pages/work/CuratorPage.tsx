import { useState } from 'react'
import { Search } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useExcuseStatus } from '@/features/work/ExcuseForm'
import { useLabels } from '@/features/work/labels'
import { FileLink, Loaded, Row, Rows, Section, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'

export default function CuratorPage() {
  const L = useL()
  const labels = useLabels()
  const excuse = useExcuseStatus()
  const { day } = useFormat()
  const group = useOp('curatorGroup')
  const excuses = useOp('excuses', {})
  const appeals = useOp('appeals')
  const { act, busy } = useAct(excuses.reload, appeals.reload)
  const [tab, setTab] = useState<'group' | 'appeals' | 'excuses'>('group')
  const [q, setQ] = useState('')
  const [risk, setRisk] = useState(false)
  const [answer, setAnswer] = useState<{ id: string; body: string } | null>(null)
  const [reply, setReply] = useState('')
  const waiting = { appeals: appeals.data?.filter((a) => a.status === 'new').length, excuses: excuses.data?.filter((e) => e.status === 'pending').length }
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'group', label: L('Студенты', 'Студенттер', 'Students') }, { value: 'appeals', label: L('Обращения', 'Өтініштер', 'Requests'), count: waiting.appeals || undefined }, { value: 'excuses', label: L('Причины пропусков', 'Босату себептері', 'Absences'), count: waiting.excuses || undefined },
      ]} />
      {tab === 'group' && (
        <Loaded state={group}>
          {(rows) => {
            const atRisk = (r: (typeof rows)[number]) => r.attention || r.average < 70 || r.attendanceRate < 85 || r.pay === 'overdue'
            const shown = rows.filter((r) => r.fullName.toLowerCase().includes(q.trim().toLowerCase()) && (!risk || atRisk(r)))
            return (
              <Section title={L(`${rows[0]?.groupName}: ${rows.length} студентов`, `${rows[0]?.groupName}: ${rows.length} студент`, `${rows[0]?.groupName}: ${rows.length} students`)}>
                <div className="my-4 flex flex-wrap items-center gap-x-6 gap-y-3">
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
              </Section>
            )
          }}
        </Loaded>
      )}
      {tab === 'appeals' && (
        <Section title={L('Обращения студентов', 'Студенттердің өтініштері', 'Requests from students')}>
          <Loaded state={appeals} empty={L('Обращений нет', 'Өтініштер жоқ', 'No requests')}>
            {(rows) => (
              <Rows>
                {rows.map((a) => (
                  <Row key={a.id} title={a.body} meta={<>{[a.fullName, a.room, day(a.createdAt)].filter(Boolean).join(' · ')}{a.answer && <span className="mt-1 block">{L('Ответ: ', 'Жауап: ', 'Answer: ')}{a.answer}</span>}</>}>
                    {a.status === 'new' ? (
                      <>
                        <Button size="sm" onClick={() => { setAnswer(a); setReply('') }}>{L('Ответить', 'Жауап беру', 'Answer')}</Button>
                        <Button size="sm" variant="outline" loading={busy} onClick={() => act('forwardAppeal', { id: a.id }, L('Передано в хозчасть', 'Шаруашылық бөліміне берілді', 'Sent to facilities'))}>{L('В хозчасть', 'Шаруашылық бөліміне', 'To facilities')}</Button>
                      </>
                    ) : <Badge tone={a.ticketStatus ? labels.ticket[a.ticketStatus][1] : 'success'}>{a.ticketStatus ? L(`Хозчасть: ${labels.ticket[a.ticketStatus][0]}`, `Шаруашылық: ${labels.ticket[a.ticketStatus][0]}`, `Facilities: ${labels.ticket[a.ticketStatus][0]}`) : L('Отвечено', 'Жауап берілді', 'Answered')}</Badge>}
                  </Row>
                ))}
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
