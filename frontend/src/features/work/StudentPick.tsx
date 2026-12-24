import { Select } from '@/components/ui/Input'
import { useL, useOp } from './ui'

/** A plain list of students grouped by group: it can be searched by typing and works on a phone */
export function StudentPick({ id, value, onChange }: { id: string; value: string; onChange: (id: string) => void }) {
  const L = useL()
  const { data = [] } = useOp('studentPicker')
  return (
    <Select id={id} required value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{L('Выберите студента', 'Студентті таңдаңыз', 'Choose a student')}</option>
      {[...new Set(data.map((s) => s.groupName))].sort().map((g) => <optgroup key={g} label={g}>{data.filter((s) => s.groupName === g).map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}</optgroup>)}
    </Select>
  )
}
