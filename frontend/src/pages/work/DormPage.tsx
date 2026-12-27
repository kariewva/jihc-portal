import { useState } from 'react'
import { isoDay } from '@/core/kit'
import type { OpResult } from '@/core/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Tabs } from '@/components/ui/Tabs'
import { Loaded, Row, Rows, Section, Stats, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'
import { clockNow } from '@/utils/clock'
import { LeaveBadge } from './FamilyPage'

export default function DormPage() {
  const L = useL()
  const { day } = useFormat()
  const [tab, setTab] = useState<'evening' | 'leaves'>('evening')
  const [date, setDate] = useState(isoDay(clockNow()))
  const evening = useOp('dormDay', { day: date })
  const leaves = useOp('leaves', {})
  const { act, busy } = useAct(leaves.reload, evening.reload)
  return (
    <div className="space-y-5">
      <Tabs value={tab} onChange={setTab} items={[{ value: 'evening', label: L('Вечерняя отметка', 'Кешкі белгілеу', 'Evening check') }, { value: 'leaves', label: L('Отпуска домой', 'Үйге демалыстар', 'Going home'), count: leaves.data?.filter((l) => l.decision === 'pending' && l.consent === 'yes').length || undefined }]} />
      {tab === 'evening' && (
        <>
          <div className="w-48"><Input type="date" value={date} max={isoDay(clockNow())} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={L('Дата', 'Күні', 'Date')} /></div>
          <Loaded state={evening} empty={L('В ваших группах никто не живёт в общежитии', 'Топтарыңызда жатақханада тұратындар жоқ', 'Nobody in your groups lives in the dormitory')}>
            {(rows) => <Evening key={date} date={date} rows={rows} onSaved={evening.reload} />}
          </Loaded>
        </>
      )}
      {tab === 'leaves' && (
        <Section title={L('Отпуска домой', 'Үйге демалыстар', 'Going home')} hint={L('Отпустить можно после согласия родителя', 'Ата-ана келіскеннен кейін жіберуге болады', 'You can let a student go after the parent agrees')}>
          <Loaded state={leaves} empty={L('Запросов нет', 'Сұраулар жоқ', 'No requests')}>
            {(rows) => (
              <Rows>
                {rows.map((l) => (
                  <Row key={l.id} title={`${l.fullName} · ${l.groupName}`} meta={`${day(l.from)} – ${day(l.to)} · ${l.reason}`}>
                    <LeaveBadge leave={l} />
                    {l.decision === 'pending' && l.consent === 'yes' && <Button size="sm" loading={busy} onClick={() => act('decideLeave', { id: l.id, ok: true }, L('Отпущен', 'Жіберілді', 'Allowed'))}>{L('Отпустить', 'Жіберу', 'Let go')}</Button>}
                    {l.decision === 'pending' && l.consent !== 'no' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('decideLeave', { id: l.id, ok: false }, L('Отказ отправлен', 'Бас тарту жіберілді', 'Refusal sent'))}>{L('Отказать', 'Бас тарту', 'Refuse')}</Button>}
                    {l.decision === 'yes' && !l.returnedAt && <Button size="sm" variant="outline" loading={busy} onClick={() => act('returned', { id: l.id }, L('Возвращение отмечено', 'Оралуы белгіленді', 'Return marked'))}>{L('Вернулся', 'Оралды', 'Is back')}</Button>}
                  </Row>
                ))}
              </Rows>
            )}
          </Loaded>
        </Section>
      )}
    </div>
  )
}

type Resident = OpResult<'dormDay'>[number]
/** Everyone is here until marked otherwise; those on leave are known already */
function Evening({ date, rows, onSaved }: { date: string; rows: Resident[]; onSaved: () => void }) {
  const L = useL()
  const { day } = useFormat()
  const { act, busy } = useAct(onSaved)
  const [marks, setMarks] = useState<Record<string, { status: 'present' | 'absent'; reason?: string }>>(() => Object.fromEntries(rows.map((r) => [r.studentId, { status: r.status ?? (r.awayUntil ? 'absent' : 'present'), reason: r.reason ?? (r.awayUntil ? L('Отпуск домой', 'Үйге демалыс', 'Went home') : undefined) }])))
  const [group,setGroup]=useState('')
  const [query,setQuery]=useState('')
  const [onlyAbsent,setOnlyAbsent]=useState(false)
  const visible=rows.filter(r=>(!group||r.groupName===group)&&(!query||[r.fullName,r.room].join(' ').toLowerCase().includes(query.toLowerCase()))&&(!onlyAbsent||marks[r.studentId].status==='absent'))
  const absent = rows.filter((r) => marks[r.studentId].status === 'absent').length
  const done = rows.every((r) => r.status)
  return (
    <Section title={L(`На месте ${rows.length - absent} из ${rows.length}`, `${rows.length} ішінен ${rows.length - absent} орнында`, `${rows.length - absent} of ${rows.length} are here`)} hint={done ? L('Отметка сохранена, её можно исправить', 'Белгілеу сақталды, түзетуге болады', 'Saved, you can still correct it') : L('Отметьте тех, кого нет, и сохраните', 'Жоқтарды белгілеп, сақтаңыз', 'Mark those who are missing and save')}
      action={<Button size="sm" loading={busy} onClick={() => act('markDorm', { day: date, marks: rows.map((r) => ({ studentId: r.studentId, ...marks[r.studentId] })) }, L('Отметка сохранена', 'Белгілеу сақталды', 'Saved'))}>{L('Сохранить', 'Сақтау', 'Save')}</Button>}>
      <Stats items={[[L('Всего','Барлығы','Total'),rows.length],[L('На месте','Орнында','Here'),rows.length-absent],[L('Отсутствуют','Жоқ','Missing'),absent],[L('Дома','Үйде','On leave'),rows.filter(r=>r.awayUntil).length]]}/>
      <div className="my-4 grid gap-2 sm:grid-cols-3">
        <Input aria-label={L('Поиск','Іздеу','Search')} placeholder={L('Имя или комната','Аты немесе бөлме','Name or room')} value={query} onChange={e=>setQuery(e.target.value)}/>
        <Select aria-label={L('Группа','Топ','Group')} value={group} onChange={e=>setGroup(e.target.value)}><option value="">{L('Все группы','Барлық топтар','All groups')}</option>{[...new Set(rows.map(r=>r.groupName))].map(g=><option key={g}>{g}</option>)}</Select>
        <Button variant={onlyAbsent?'primary':'outline'} onClick={()=>setOnlyAbsent(v=>!v)}>{L('Только отсутствующие','Тек жоқтар','Missing only')}</Button>
      </div>
      {!visible.length&&<p className="text-sm text-muted">{L('Никого не найдено','Ешкім табылмады','No matching residents')}</p>}
      <div className="grid gap-x-12 lg:grid-cols-2">
        {visible.map((r) => {
          const m = marks[r.studentId]
          const gone = m.status === 'absent'
          return (
            <div key={r.studentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-soft py-2.5">
              <div className="min-w-0 flex-1">
                <p className={cn('text-[15px] font-medium', gone && 'text-error')}>{r.fullName}</p>
                <p className="text-[14px] text-muted">{L(`комната ${r.room}, ${r.groupName}`, `${r.room} бөлме, ${r.groupName}`, `room ${r.room}, ${r.groupName}`)}</p>
              </div>
              {r.awayUntil && <Badge tone="primary">{L(`Дома до ${day(r.awayUntil)}`, `${day(r.awayUntil)} дейін үйде`, `Home until ${day(r.awayUntil)}`)}</Badge>}
              {gone && <Input className="h-9 w-40" value={m.reason ?? ''} onChange={(e) => setMarks({ ...marks, [r.studentId]: { status: 'absent', reason: e.target.value } })} placeholder={L('Причина', 'Себебі', 'Reason')} aria-label={L(`Причина: ${r.fullName}`, `Себебі: ${r.fullName}`, `Reason: ${r.fullName}`)} />}
              <button aria-pressed={gone} onClick={() => setMarks({ ...marks, [r.studentId]: { status: gone ? 'present' : 'absent' } })} className={cn('h-9 w-26 rounded-[8px] border text-[14px]', gone ? 'border-error bg-error font-medium text-white' : 'border-[#c3cddb] text-ink hover:border-[#9fb0c6] hover:bg-line-soft')}>
                {gone ? L('Нет', 'Жоқ', 'Missing') : L('На месте', 'Орнында', 'Here')}
              </button>
            </div>
          )
        })}
      </div>
    </Section>
  )
}
