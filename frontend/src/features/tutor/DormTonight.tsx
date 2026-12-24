import { BedDouble } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { useL, useOp } from '@/features/work/ui'

/** The evening check of the dormitory in one line; the list itself is on its own page */
export function DormTonight() {
  const L = useL()
  const { data } = useOp('dormDay', {})
  const leaves = useOp('leaves', {})
  if (!data?.length) return null
  const done = data.every((r) => r.status)
  const here = data.filter((r) => (r.status ? r.status === 'present' : !r.awayUntil)).length
  const waiting = leaves.data?.filter((l) => l.decision === 'pending' && l.consent === 'yes').length ?? 0
  return (
    <Card className="pb-4">
      <CardHeader title={L('Вечерняя отметка', 'Кешкі белгілеу', 'Evening check')} icon={<BedDouble />} subtitle={L(`Живут в общежитии: ${data.length}`, `Жатақханада тұрады: ${data.length}`, `Dormitory residents: ${data.length}`)} />
      <div className="flex flex-wrap items-center gap-3 px-5">
        <Badge tone={done ? 'success' : 'warning'}>{done ? L(`На месте ${here}`, `Орнында ${here}`, `${here} are here`) : L('Сегодня ещё не отмечали', 'Бүгін әлі белгіленбеді', 'Not checked today')}</Badge>
        {waiting > 0 && <Badge tone="primary">{L(`Просят отпустить домой: ${waiting}`, `Үйге сұранғандар: ${waiting}`, `Asking to go home: ${waiting}`)}</Badge>}
        <ButtonLink to="/app/dorm" size="sm" variant="secondary" className="ml-auto">{done ? L('Открыть список', 'Тізімді ашу', 'Open the list') : L('Отметить', 'Белгілеу', 'Check now')}</ButtonLink>
      </div>
    </Card>
  )
}
