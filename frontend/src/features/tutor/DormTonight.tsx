import { ButtonLink } from '@/components/ui/Button'
import { useL, useOp } from '@/features/work/ui'

/** The evening check of the dormitory, the first thing a tutor has to do; the list itself is on its own page */
export function DormTonight() {
  const L = useL()
  const { data } = useOp('dormDay', {})
  const leaves = useOp('leaves', {})
  if (!data?.length) return null
  const done = data.every((r) => r.status)
  const here = data.filter((r) => (r.status ? r.status === 'present' : !r.awayUntil)).length
  const waiting = leaves.data?.filter((l) => l.decision === 'pending' && l.consent === 'yes').length ?? 0
  return (
    <section className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b border-line pb-6">
      <div>
        <p className="text-[15px] text-muted">{L('Вечерняя отметка в общежитии', 'Жатақханадағы кешкі белгілеу', 'Evening check in the dormitory')}</p>
        <h2 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">
          {done
            ? L(`На месте ${here} из ${data.length}`, `${data.length} ішінен ${here} орнында`, `${here} of ${data.length} are here`)
            : L('Сегодня ещё не отмечали', 'Бүгін әлі белгіленбеді', 'Not checked today')}
        </h2>
        <p className="mt-2 text-[14px] text-muted">
          {L(`Живут в общежитии: ${data.length}`, `Жатақханада тұрады: ${data.length}`, `Dormitory residents: ${data.length}`)}
          {waiting > 0 && (
            <span className="font-medium text-warning">{L(`, просят отпустить домой: ${waiting}`, `, үйге сұранғандар: ${waiting}`, `, asking to go home: ${waiting}`)}</span>
          )}
        </p>
      </div>
      <ButtonLink to="/app/dorm" variant={done ? 'outline' : 'primary'}>
        {done ? L('Открыть список', 'Тізімді ашу', 'Open the list') : L('Отметить', 'Белгілеу', 'Check now')}
      </ButtonLink>
    </section>
  )
}
