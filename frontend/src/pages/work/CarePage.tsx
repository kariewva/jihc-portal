import { useState } from 'react'
import { Lock, Plus } from 'lucide-react'
import type { CareRecordRow } from '@/core/db'
import { isoDay, plusDays } from '@/core/kit'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/features/auth/AuthProvider'
import { StudentPick } from '@/features/work/StudentPick'
import { FULL_FORM, Actions, Loaded, Note, Section, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { clockNow } from '@/utils/clock'

/** The psychologist and the medical office: each has a closed list of their own */
export default function CarePage() {
  const L = useL()
  const { day } = useFormat()
  const { user } = useAuth()
  const medic = user?.role === 'medic'
  const records = useOp('careRecords')
  const exempt = useOp('exemptions', undefined, !medic)
  const { act, busy } = useAct(records.reload, exempt.reload)
  const [open, setOpen] = useState<{ title: string; body: string } | null>(null)
  const [form, setForm] = useState<'record' | 'exempt' | null>(null)
  const kind: Record<CareRecordRow['type'], string> = { consult: L('Консультация', 'Кеңес', 'Consultation'), appeal: L('Обращение', 'Өтініш', 'Request'), visit: L('Приём', 'Қабылдау', 'Visit') }
  return (
    <div className="space-y-8">
      <Note><Lock className="mr-1.5 inline size-4 align-[-3px]" />{L('Содержание записей видите только вы. Даже директор видит лишь их число. Каждое открытие записи остаётся в журнале.', 'Жазбалардың мазмұнын тек сіз көресіз. Директор да тек санын көреді. Әр ашу журналда қалады.', 'Only you see what the records say. Even the director sees just their number. Every opening is logged.')}</Note>
      <Section title={L('Записи', 'Жазбалар', 'Records')} action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setForm('record')}>{L('Новая запись', 'Жаңа жазба', 'New record')}</Button>}>
        <Loaded state={records} empty={L('Записей нет', 'Жазбалар жоқ', 'No records')}>
          {(rows) => (
            <Table stack head={[L('Студент', 'Студент', 'Student'), L('Группа', 'Топ', 'Group'), L('Вид', 'Түрі', 'Kind'), L('Дата', 'Күні', 'Date'), '']}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{r.fullName}</td><td>{r.groupName}</td><td>{kind[r.type]}</td><td className="text-muted">{day(r.day)}</td>
                  <Actions>
                  {r.flagged && <Badge tone="warning">{L(`Внимание до ${day(r.flagUntil)}`, `${day(r.flagUntil)} дейін назар аудару`, `Attention until ${day(r.flagUntil)}`)}</Badge>}
                  {r.flagged && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('dropFlag', { id: r.id }, L('Отметка снята', 'Белгі алынды', 'Flag removed'))}>{L('Снять отметку', 'Белгіні алу', 'Remove the flag')}</Button>}
                  <Button size="sm" variant="secondary" loading={busy} onClick={async () => { const x = await act('careRecord', { id: r.id }); if (x) setOpen({ title: `${r.fullName}, ${day(r.day)}`, body: x.body }) }}>{L('Открыть', 'Ашу', 'Open')}</Button>
                  </Actions>
                </tr>
              ))}
            </Table>
          )}
        </Loaded>
      </Section>
      {medic && (
        <Section title={L('Освобождения', 'Босатулар', 'Exemptions')} hint={L('Куратор и родитель узнают сразу. Освобождение от всех занятий закрывает пропуски.', 'Куратор мен ата-ана бірден біледі. Барлық сабақтан босату өткізілген сабақтарды жабады.', 'The curator and the parent learn at once. A full exemption covers the absences.')} action={<Button size="sm" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setForm('exempt')}>{L('Выдать', 'Беру', 'Give')}</Button>}>
          <Loaded state={exempt} empty={L('Освобождений нет', 'Босатулар жоқ', 'No exemptions')}>
            {(rows) => (
              <Table stack head={[L('Студент', 'Студент', 'Student'), L('Группа', 'Топ', 'Group'), L('От чего', 'Неден', 'From what'), L('Когда', 'Қашан', 'When'), '']}>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td className="font-medium">{e.fullName}</td><td>{e.groupName}</td><td>{e.scope === 'pe' ? L('Физкультура', 'Дене шынықтыру', 'Physical education') : L('Все занятия', 'Барлық сабақ', 'Every lesson')}</td><td className="text-muted">{day(e.from)} – {day(e.to)}</td>
                    <Actions>{e.active && <Badge tone="success">{L('Действует', 'Жарамды', 'Active')}</Badge>}</Actions>
                  </tr>
                ))}
              </Table>
            )}
          </Loaded>
        </Section>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title}><p className="text-[14.5px] leading-relaxed whitespace-pre-wrap">{open?.body}</p></Modal>
      {form === 'record' && <RecordForm kinds={kind} medic={medic} onClose={() => setForm(null)} onDone={records.reload} />}
      {form === 'exempt' && <ExemptForm onClose={() => setForm(null)} onDone={exempt.reload} />}
    </div>
  )
}
function RecordForm({ kinds, medic, onClose, onDone }: { kinds: Record<CareRecordRow['type'], string>; medic: boolean; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const [studentId, setStudent] = useState('')
  const [type, setType] = useState<CareRecordRow['type']>(medic ? 'visit' : 'consult')
  const [body, setBody] = useState('')
  const [flagDays, setFlag] = useState('')
  return (
    <Modal open onClose={onClose} title={L('Новая запись', 'Жаңа жазба', 'New record')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('addCareRecord', { studentId, type, body, flagDays: flagDays ? Number(flagDays) : undefined }, L('Запись сохранена', 'Жазба сақталды', 'Record saved'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Студент', 'Студент', 'Student')} htmlFor="cr-who"><StudentPick id="cr-who" value={studentId} onChange={setStudent} /></Field>
          <Field label={L('Вид', 'Түрі', 'Kind')} htmlFor="cr-type"><Select id="cr-type" value={type} onChange={(e) => setType(e.target.value as CareRecordRow['type'])}>{Object.entries(kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        </div>
        <Field label={L('Содержание', 'Мазмұны', 'Contents')} htmlFor="cr-body"><Textarea id="cr-body" required value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        <Field label={L('Попросить куратора и воспитателя о внимании', 'Куратор мен тәрбиешіден назар аударуды сұрау', 'Ask the curator and the tutor for attention')} htmlFor="cr-flag" hint={L('Они увидят только отметку, без причины', 'Олар себебін емес, тек белгіні көреді', 'They see only the flag, never the reason')}>
          <Select id="cr-flag" value={flagDays} onChange={(e) => setFlag(e.target.value)}><option value="">{L('Не нужно', 'Қажет емес', 'No need')}</option>{[7, 14, 30, 60].map((n) => <option key={n} value={n}>{L(`на ${n} дней`, `${n} күнге`, `for ${n} days`)}</option>)}</Select>
        </Field>
        <Button type="submit" loading={busy}>{L('Сохранить', 'Сақтау', 'Save')}</Button>
      </form>
    </Modal>
  )
}
function ExemptForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const now = isoDay(clockNow())
  const [f, setF] = useState<{ studentId: string; scope: 'pe' | 'all'; from: string; to: string }>({ studentId: '', scope: 'pe', from: now, to: plusDays(now, 7) })
  return (
    <Modal open onClose={onClose} title={L('Освобождение', 'Босату', 'Exemption')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('addExemption', f, L('Освобождение выдано', 'Босату берілді', 'Exemption given'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('Студент', 'Студент', 'Student')} htmlFor="em-who"><StudentPick id="em-who" value={f.studentId} onChange={(studentId) => setF({ ...f, studentId })} /></Field>
          <Field label={L('От чего', 'Неден', 'From what')} htmlFor="em-scope"><Select id="em-scope" value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value as 'pe' | 'all' })}><option value="pe">{L('Физкультура', 'Дене шынықтыру', 'Physical education')}</option><option value="all">{L('Все занятия', 'Барлық сабақ', 'Every lesson')}</option></Select></Field>
          <Field label={L('С', 'Бастап', 'From')} htmlFor="em-from"><Input id="em-from" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
          <Field label={L('По', 'Дейін', 'To')} htmlFor="em-to"><Input id="em-to" type="date" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        </div>
        <Button type="submit" loading={busy}>{L('Выдать', 'Беру', 'Give')}</Button>
      </form>
    </Modal>
  )
}
