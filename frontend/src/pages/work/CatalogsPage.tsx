import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { Catalogs } from '@/core/ops/office'
import { Button, IconButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Loaded, Section, Table, useAct, useL, useOp } from '@/features/work/ui'

export default function CatalogsPage() {
  const state = useOp('catalogs')
  return <Loaded state={state}>{(c) => <Form saved={c} />}</Loaded>
}
function Form({ saved }: { saved: Catalogs }) {
  const L = useL()
  const { act, busy } = useAct()
  // numbers are kept as typed until saving
  const [scale, setScale] = useState(saved.scale.map((b) => ({ min: String(b.min), letter: b.letter, five: String(b.five), gpa: String(b.gpa) })))
  const [controls, setControls] = useState(saved.controls.map((c) => ({ name: c.name, weight: String(c.weight) })))
  const cell = <T extends Record<string, string>>(list: T[], set: (l: T[]) => void, i: number, key: keyof T & string, label: string) => <Input className="h-10 min-w-16" value={list[i][key]} aria-label={`${label}, ${i + 1}`} onChange={(e) => set(list.map((x, j) => (j === i ? { ...x, [key]: e.target.value } : x)))} />
  const drop = L('Убрать строку', 'Жолды алып тастау', 'Remove the row')
  const H = { min: L('От, баллов', 'Балл, бастап', 'From, points'), letter: L('Буква', 'Әріп', 'Letter'), five: L('По пятибалльной', 'Бес балдық', 'Five-point'), name: L('Тип контроля', 'Бақылау түрі', 'Control type'), weight: L('Вес', 'Салмағы', 'Weight') }
  return (
    <div className="space-y-6">
      <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[3fr_2fr]">
        <Section title={L('Шкала оценок', 'Бағалау шкаласы', 'Grade scale')} hint={L('Нижняя граница каждой оценки, последняя строка начинается с нуля', 'Әр бағаның төменгі шегі, соңғы жол нөлден басталады', 'The lower limit of each grade, the last row starts at zero')}>
          <Table min={300} head={[H.min, H.letter, H.five, 'GPA', '']}>
            {scale.map((_, i) => <tr key={i}><td>{cell(scale, setScale, i, 'min', H.min)}</td><td>{cell(scale, setScale, i, 'letter', H.letter)}</td><td>{cell(scale, setScale, i, 'five', H.five)}</td><td>{cell(scale, setScale, i, 'gpa', 'GPA')}</td><td><IconButton label={drop} onClick={() => setScale(scale.filter((__, j) => j !== i))}><X className="size-4" /></IconButton></td></tr>)}
          </Table>
          <Button className="mt-3" size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setScale([...scale, { min: '', letter: '', five: '', gpa: '' }])}>{L('Добавить строку', 'Жол қосу', 'Add a row')}</Button>
        </Section>
        <Section title={L('Типы контроля', 'Бақылау түрлері', 'Control types')} hint={L('Чем больше вес, тем сильнее оценка влияет на итог', 'Салмағы көп болса, баға қорытындыға көбірек әсер етеді', 'A bigger weight counts more in the final grade')}>
          <Table min={300} head={[H.name, H.weight, '']}>
            {controls.map((_, i) => <tr key={i}><td>{cell(controls, setControls, i, 'name', H.name)}</td><td>{cell(controls, setControls, i, 'weight', H.weight)}</td><td><IconButton label={drop} onClick={() => setControls(controls.filter((__, j) => j !== i))}><X className="size-4" /></IconButton></td></tr>)}
          </Table>
          <Button className="mt-3" size="sm" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setControls([...controls, { name: '', weight: '1' }])}>{L('Добавить строку', 'Жол қосу', 'Add a row')}</Button>
        </Section>
      </div>
      <Button loading={busy} onClick={() => act('saveCatalogs', { scale: scale.map((b) => ({ letter: b.letter, min: b.min === '' ? NaN : Number(b.min), five: Number(b.five), gpa: Number(b.gpa.replace(',', '.')) })), controls: controls.map((c) => ({ name: c.name, weight: Number(c.weight) })) }, L('Справочники сохранены', 'Анықтамалықтар сақталды', 'Catalogues saved'))}>{L('Сохранить', 'Сақтау', 'Save')}</Button>
    </div>
  )
}
