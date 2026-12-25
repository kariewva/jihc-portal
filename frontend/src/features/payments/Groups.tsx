import type { OpResult } from '@/core/routes'
import { useLabels } from '@/features/work/labels'
import { useFormat, useL } from '@/features/work/ui'
import { sum, useWords } from './kit'

/** Where the debt sits: a group opens as a filtered list */
export function Groups({ data, onGroup }: { data: OpResult<'payOverview'>; onGroup: (group: string) => void }) {
  const L = useL()
  const labels = useLabels()
  const words = useWords()
  const { money } = useFormat()
  const top = Math.max(1, ...data.groups.map((g) => g.debt))
  return (
    <div className="grid gap-x-16 gap-y-10 xl:grid-cols-[minmax(0,1fr)_400px]">
      <section>
        <h2 className="border-b border-ink pb-2 text-[14px] font-semibold">{L('Долг по группам', 'Топтар бойынша қарыз', 'Debt by group')}</h2>
        <ul className="divide-y divide-line-soft">
          {data.groups.map((g) => (
            <li key={g.group}>
              <button
                onClick={() => onGroup(g.group)}
                className="-mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-4 rounded-[8px] px-3 py-3 text-left hover:bg-line-soft"
              >
                <span className="text-[15px] font-medium">{g.group}</span>
                <span className="block h-3">
                  <span className="block h-full rounded-r-[4px] bg-primary" style={{ width: `${(g.debt / top) * 100}%` }} />
                </span>
                <span className="text-right">
                  <span className="tabular block text-[15px] font-semibold">{money(g.debt)}</span>
                  <span className="block text-[13px] text-muted">{words.students(g.debtors)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="border-b border-ink pb-2 text-[14px] font-semibold">{L('Сколько собрано', 'Қанша жиналды', 'How much is collected')}</h2>
        <ul className="divide-y divide-line-soft">
          {data.kinds.map((k) => {
            const share = (k.charged - k.left) / k.charged
            return (
              <li key={k.kind} className="py-4">
                <p className="flex justify-between text-[15px] font-medium">
                  <span>{labels.charge[k.kind]}</span>
                  <span className="tabular">{Math.floor(share * 100)}%</span>
                </p>
                <div className="my-2 h-3 overflow-hidden rounded-[4px] bg-light">
                  <div className="h-full bg-primary" style={{ width: `${share * 100}%` }} />
                </div>
                <p className="tabular text-[13px] text-muted">
                  {L(
                    `${sum(k.charged - k.left)} из ${money(k.charged)}`,
                    `${money(k.charged)} ішінен ${sum(k.charged - k.left)}`,
                    `${sum(k.charged - k.left)} of ${money(k.charged)}`,
                  )}
                </p>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
