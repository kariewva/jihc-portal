import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import type { GovSystem } from '@/core/db'
import type { GovField } from '@/core/ops/people'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { useLabels } from '@/features/work/labels'
import { Loaded, Note, Row, Rows, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { downloadCsv } from '@/utils/sheet'

/** Data for Balazhan and SmartNation: the curator copies it by hand, the portal remembers who is already there */
export default function GovPage() {
  const L = useL()
  const { day } = useFormat()
  const [system, setSystem] = useState<GovSystem>('balazhan')
  const [open, setOpen] = useState<string | null>(null)
  const list = useOp('govList', { system })
  const { act, busy } = useAct(list.reload)
  const names = useFieldNames()
  return (
    <div className="space-y-5">
      <Tabs value={system} onChange={setSystem} items={[{ value: 'balazhan', label: 'Balazhan' }, { value: 'smartnation', label: 'SmartNation' }]} />
      <Note>{L('Портал сам ничего не отправляет: откройте студента, скопируйте поля в систему и отметьте перенос. Каждое открытие и выгрузка записываются в журнал.', 'Портал өзі ештеңе жібермейді: студентті ашып, өрістерді жүйеге көшіріңіз де, көшіруді белгілеңіз. Әр ашу мен жүктеу журналға жазылады.', 'The portal sends nothing itself: open a student, copy the fields into the system and mark it done. Every opening and export is logged.')}</Note>
      <Loaded state={list}>
        {(rows) => (
          <Section title={L(`Перенесено: ${rows.filter((r) => r.state === 'done').length} из ${rows.length}`, `Көшірілді: ${rows.length} ішінен ${rows.filter((r) => r.state === 'done').length}`, `Transferred: ${rows.filter((r) => r.state === 'done').length} of ${rows.length}`)}
            action={<Button size="sm" variant="outline" loading={busy} icon={<Download className="size-4" />} onClick={async () => { const r = await act('govExport', { system }); if (r) downloadCsv(`${system}.csv`, [r.fields.map((f) => names[f]), ...r.rows]) }}>{L('Скачать группу', 'Топты жүктеу', 'Download the group')}</Button>}>
            <div className="grid gap-x-12 lg:grid-cols-2">
              {rows.map((r) => (
                <div key={r.studentId} className="flex items-center justify-between gap-4 border-b border-line-soft py-1.5 text-[15px]">
                  <button className="min-w-0 truncate font-medium hover:text-primary" onClick={() => setOpen(r.studentId)}>{r.fullName}</button>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone={r.state === 'done' ? 'success' : r.state === 'changed' ? 'warning' : 'neutral'}>{r.state === 'done' ? L(`перенесён ${day(r.at)}`, `${day(r.at)} көшірілді`, `done ${day(r.at)}`) : r.state === 'changed' ? L('данные изменились', 'деректер өзгерді', 'data changed') : L('не перенесён', 'көшірілмеді', 'not yet')}</Badge>
                  <Button size="sm" variant="ghost" onClick={() => setOpen(r.studentId)}>{L('Открыть', 'Ашу', 'Open')}</Button>
                  </span>
                </div>
              ))}
            </div>
          </Section>
        )}
      </Loaded>
      {open && <Fields system={system} id={open} onClose={() => setOpen(null)} onDone={list.reload} />}
    </div>
  )
}
function useFieldNames(): Record<GovField, string> {
  const L = useL()
  return {
    iin: L('ИИН', 'ЖСН', 'IIN'), fullName: L('ФИО', 'Аты-жөні', 'Full name'), lastName: L('Фамилия', 'Тегі', 'Last name'), firstName: L('Имя', 'Аты', 'First name'), birthDate: L('Дата рождения', 'Туған күні', 'Birth date'), gender: L('Пол', 'Жынысы', 'Gender'),
    citizenship: L('Гражданство', 'Азаматтығы', 'Citizenship'), address: L('Адрес', 'Мекенжайы', 'Address'), phone: L('Телефон', 'Телефон', 'Phone'), school: L('Школа', 'Мектеп', 'School'), parentName: L('Родитель', 'Ата-ана', 'Parent'), parentPhone: L('Телефон родителя', 'Ата-ана телефоны', 'Parent’s phone'),
    parentWork: L('Место работы родителя', 'Ата-ананың жұмыс орны', 'Parent’s work'), groupName: L('Группа', 'Топ', 'Group'), course: L('Курс', 'Курс', 'Year'), specialty: L('Специальность', 'Мамандық', 'Specialty'), funding: L('Форма обучения', 'Оқу түрі', 'Funding'),
  }
}
function Fields({ system, id, onClose, onDone }: { system: GovSystem; id: string; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const names = useFieldNames()
  const labels = useLabels()
  const toast = useToast()
  const state = useOp('govStudent', { system, id })
  const { act, busy } = useAct(onDone)
  const show = (field: GovField, v: string) => (field === 'gender' ? labels.gender[v as 'male' | 'female'] : field === 'funding' ? labels.funding[v as 'paid' | 'grant'] : v)
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast({ kind: 'success', title: L('Скопировано', 'Көшірілді', 'Copied') })
    } catch {
      toast({ kind: 'error', title: L('Браузер не дал скопировать', 'Браузер көшіруге рұқсат бермеді', 'The browser did not allow copying') })
    }
  }
  return (
    <Modal open onClose={onClose} title={state.data?.fullName ?? '…'} footer={<Button loading={busy} onClick={async () => { if (await act('govMark', { system, id }, L('Отмечено', 'Белгіленді', 'Marked'))) onClose() }}>{L('Я перенёс данные', 'Деректерді көшірдім', 'I have transferred it')}</Button>}>
      <Loaded state={state}>
        {({ fields }) => (
          <Rows>
            {fields.map((f) => (
              <Row key={f.field} title={show(f.field, f.value) || '—'} meta={names[f.field]}>
                <Button size="sm" variant="ghost" icon={<Copy className="size-4" />} onClick={() => copy(show(f.field, f.value))} aria-label={L(`Копировать: ${names[f.field]}`, `Көшіру: ${names[f.field]}`, `Copy: ${names[f.field]}`)}>{L('Копировать', 'Көшіру', 'Copy')}</Button>
              </Row>
            ))}
          </Rows>
        )}
      </Loaded>
    </Modal>
  )
}
