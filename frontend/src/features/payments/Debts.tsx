import { useDeferredValue, useRef, useState, type KeyboardEvent } from 'react'
import { Download, Search } from 'lucide-react'
import type { AccountRow } from '@/core/ops/payments'
import { useAct, useFormat, useL } from '@/features/work/ui'
import { useLabels } from '@/features/work/labels'
import { cn } from '@/utils'
import { downloadCsv } from '@/utils/sheet'
import { FilterPicks, WHENS, sum, useWords, whenOf, type Filter, type When } from './kit'

const PAGE = 60
const COLOR: Record<When, string> = { overdue: 'bg-error', soon: 'bg-primary', later: 'bg-[#a9c4f5]' }

export type Scope = 'debt' | 'paid' | 'all'
export interface View {
  scope: Scope
  when: When | null
}

/** The whole debt as one line, split by how soon it is due. A part of the line is also a filter. */
export function DebtLine({ rows, view, onView }: { rows: AccountRow[]; view: View; onView: (v: View) => void }) {
  const L = useL()
  const words = useWords()
  const parts = WHENS.map((when) => {
    const list = rows.filter((r) => whenOf(r) === when)
    return { when, n: list.length, debt: list.reduce((a, r) => a + r.debt, 0) }
  })
  const total = parts.reduce((a, p) => a + p.debt, 0)
  const pick = (when: When) => onView({ scope: 'debt', when: view.when === when ? null : when })
  if (!total) return null
  return (
    <div className="mt-6">
      <div className="flex h-3 gap-[2px]" aria-hidden>
        {parts
          .filter((p) => p.debt)
          .map((p) => (
            <span
              key={p.when}
              style={{ flexGrow: p.debt, flexBasis: 0 }}
              className={cn('min-w-1 transition-opacity duration-200 first:rounded-l-[4px] last:rounded-r-[4px]', COLOR[p.when], view.when && view.when !== p.when && 'opacity-25')}
            />
          ))}
      </div>
      <div className="mt-2 grid gap-x-6 sm:grid-cols-3" role="group" aria-label={L('Долг по срокам', 'Мерзімі бойынша қарыз', 'Debt by date')}>
        {parts.map((p) => (
          <button
            key={p.when}
            disabled={!p.n}
            aria-pressed={view.when === p.when}
            onClick={() => pick(p.when)}
            className={cn(
              '-mx-2 flex items-baseline justify-between gap-3 rounded-[8px] px-2 py-2 text-left hover:bg-line-soft disabled:opacity-50 sm:block',
              view.when === p.when && 'bg-ice hover:bg-ice',
            )}
          >
            <span className="flex items-center gap-2 text-[14px] text-muted">
              <i className={cn('size-2.5 shrink-0 rounded-[3px]', COLOR[p.when])} />
              {words.when[p.when]}
            </span>
            <span className="tabular block text-[15px] font-semibold whitespace-nowrap sm:mt-0.5 sm:pl-[18px]">
              {sum(p.debt)} ₸<span className="font-normal text-muted max-sm:hidden">, {words.students(p.n)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function Debts({
  rows,
  filter,
  view,
  onView,
  openId,
  onOpen,
  grouped = false,
}: {
  rows: AccountRow[]
  filter: Filter
  view: View
  onView: (v: View) => void
  openId: string | null
  onOpen: (id: string) => void
  grouped?: boolean
}) {
  const L = useL()
  const labels = useLabels()
  const words = useWords()
  const { day } = useFormat()
  const { act } = useAct()
  const [limit, setLimit] = useState(PAGE)
  const list = useRef<HTMLDivElement>(null)
  const searching = useDeferredValue(filter.f.q.trim() !== '')
  // a search looks through everyone: a person who asks at the desk may owe nothing
  const inView = (r: AccountRow) => searching || view.scope === 'all' || (view.scope === 'paid' ? r.status === 'paid' : r.debt > 0 && (!view.when || whenOf(r) === view.when))
  const shown = filter.shown.filter(inView)
  const groupKeys = [...new Set(shown.map(r => r.groupId))]
    .sort((a, b) => {
      const x = shown.find(r => r.groupId === a)!, y = shown.find(r => r.groupId === b)!
      return (x.course ?? 99) - (y.course ?? 99) || x.groupName.localeCompare(y.groupName, 'ru', { numeric: true })
    })
  const blocks = grouped ? groupKeys.map(key => {
    const list = shown.filter(r => r.groupId === key).sort((a,b) => a.fullName.localeCompare(b.fullName, 'ru'))
    const r = list[0]
    return { key, when: null, list, heading: [r.course ? L(`Курс ${r.course}`, `${r.course}-курс`, `Year ${r.course}`) : '', r.groupName].filter(Boolean).join(' · ') }
  }) : [...WHENS, null]
    .map((when) => ({
      key: when ?? "none",
      heading: when ? words.when[when] : L("Долга нет", "Қарыз жоқ", "Nothing due"),
      when,
      list: shown
        .filter((r) => whenOf(r) === when)
        .sort((a, b) => b.overdueDays - a.overdueDays || (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.fullName.localeCompare(b.fullName, 'ru')),
    }))
    .filter((b) => b.list.length)
  const starts = blocks.map((_, i) => blocks.slice(0, i).reduce((a, b) => a + b.list.length, 0))

  const save = async () => {
    if (!(await act('logExport', { dataset: 'accounts', rows: shown.length }))) return
    downloadCsv('payments.csv', [
      [
        L('Студент', 'Студент', 'Student'),
        L('Группа', 'Топ', 'Group'),
        L('Договор', 'Шарт', 'Contract'),
        L('Начислено', 'Есептелді', 'Charged'),
        L('Оплачено', 'Төленді', 'Paid'),
        L('Долг', 'Қарыз', 'Due'),
        L('Срок', 'Мерзімі', 'Due date'),
      ],
      ...shown.map((r) => [r.fullName, r.groupName, r.contractNo ?? '', r.charged, r.paid, r.debt, r.dueDate ?? '']),
    ])
  }
  const move = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const all = [...(list.current?.querySelectorAll<HTMLButtonElement>('[data-person]') ?? [])]
    const next = all[all.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1)]
    if (next) {
      e.preventDefault()
      next.focus()
    }
  }
  const scopes: [Scope, string, number][] = [
    ['debt', L('Должны', 'Қарызы бар', 'Owe'), rows.filter((r) => r.debt > 0).length],
    ['paid', L('Без долга', 'Қарызы жоқ', 'Nothing due'), rows.filter((r) => r.status === 'paid').length],
    ['all', L('Все', 'Барлығы', 'Everyone'), rows.length],
  ]
  const excel = (className: string) => (
    <button
      onClick={save}
      disabled={!shown.length}
      className={cn('flex h-10 items-center gap-2 rounded-[8px] px-2 text-[14px] text-muted hover:bg-line-soft hover:text-ink disabled:opacity-50', className)}
    >
      <Download className="size-4" />
      Excel
    </button>
  )
  return (
    <div onKeyDown={move}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <label className="flex h-12 min-w-60 flex-1 items-center gap-3 rounded-[10px] border border-[#c3cddb] bg-surface px-3.5 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
          <Search className="size-[18px] shrink-0 text-muted" />
          <input
            value={filter.f.q}
            onChange={(e) => filter.set({ q: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && shown.length) onOpen(blocks[0].list[0].studentId)
            }}
            aria-label={L('Поиск', 'Іздеу', 'Search')}
            placeholder={L('Фамилия или номер договора', 'Тегі немесе шарт нөмірі', 'Surname or contract number')}
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint"
          />
        </label>
        <div className="-ml-2 flex" role="group" aria-label={L('Кого показать', 'Кімді көрсету', 'Who to show')}>
          {scopes.map(([scope, label, n]) => {
            const on = !searching && view.scope === scope
            return (
              <button
                key={scope}
                aria-pressed={on}
                onClick={() => {
                  filter.set({ q: '' })
                  setLimit(PAGE)
                  onView({ scope, when: null })
                }}
                className={cn('h-10 rounded-[8px] px-2 text-[14px] whitespace-nowrap hover:bg-line-soft', on ? 'font-semibold text-ink' : 'text-muted')}
              >
                {label} <span className="tabular font-normal text-muted">{n}</span>
              </button>
            )
          })}
        </div>
        {excel('sm:hidden')}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-1">
        <FilterPicks filter={filter} />
        {excel('max-sm:hidden')}
      </div>

      <div ref={list} className="mt-3">
        {!shown.length && (
          <p className="border-t border-line py-10 text-[15px] text-muted">
            {L(
              'Никого не нашли. Проверьте фамилию или снимите фильтры.',
              'Ешкім табылмады. Тегін тексеріңіз немесе сүзгілерді алыңыз.',
              'Nobody found. Check the surname or clear the filters.',
            )}
          </p>
        )}
        {blocks.map((b, i) => {
          const part = b.list.slice(0, Math.max(0, limit - starts[i]))
          if (!part.length) return null
          return (
            <section key={b.key} className="pb-6">
              <h2 className="sticky top-[var(--header-h)] z-10 flex items-baseline justify-between gap-4 border-b border-ink bg-surface pt-3 pb-2 text-[14px] font-semibold">
                <span className={cn(b.when === 'overdue' && 'text-error')}>{b.heading}</span>
                {b.when || grouped ? (
                  <span className="tabular">{sum(b.list.reduce((a, r) => a + r.debt, 0))} ₸</span>
                ) : (
                  <span className="tabular font-normal text-muted">{b.list.length}</span>
                )}
              </h2>
              <ul className="divide-y divide-line-soft">
                {part.map((r) => (
                  <li key={r.studentId}>
                    <button
                      data-person
                      aria-pressed={openId === r.studentId}
                      onClick={() => onOpen(r.studentId)}
                      className={cn(
                        '-mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-[8px] px-3 py-2.5 text-left focus-visible:outline-offset-[-2px] sm:grid-cols-[minmax(0,1fr)_9.5rem_8rem]',
                        openId === r.studentId ? 'bg-light' : 'hover:bg-line-soft',
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-medium">{r.fullName}</span>
                        <span className="block truncate text-[13px] text-muted">
                          {r.groupName}, {r.contractNo ?? labels.funding.grant.toLowerCase()}
                          <span className="sm:hidden">
                            {r.debt > 0 &&
                              (r.overdueDays ? <span className="text-error"> · {words.late(r.overdueDays)}</span> : ` · ${L('до', 'мерзімі', 'by')} ${day(r.dueDate)}`)}
                          </span>
                        </span>
                      </span>
                      <span className={cn('text-[14px] max-sm:hidden', r.overdueDays ? 'text-error' : 'text-muted')}>
                        {r.debt ? (r.overdueDays ? words.late(r.overdueDays) : L(`до ${day(r.dueDate)}`, `мерзімі ${day(r.dueDate)}`, `by ${day(r.dueDate)}`)) : ''}
                      </span>
                      <span className="tabular text-right">
                        {r.debt ? (
                          <>
                            <span className="block text-[16px] font-semibold">{sum(r.debt)}</span>
                            <span className="block text-[13px] text-muted">{L(`из ${sum(r.charged)}`, `${sum(r.charged)} ішінен`, `of ${sum(r.charged)}`)}</span>
                          </>
                        ) : (
                          <span className="text-[14px] text-muted">
                            {r.charged ? L(`внесено ${sum(r.paid)}`, `төленді ${sum(r.paid)}`, `paid ${sum(r.paid)}`) : L('не начисляли', 'есептелмеген', 'no charges')}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        {shown.length > limit && (
          <button className="h-11 w-full rounded-[8px] bg-line-soft text-[14px] font-medium hover:bg-line" onClick={() => setLimit(limit + PAGE)}>
            {L(`Показать ещё, осталось ${shown.length - limit}`, `Тағы көрсету, ${shown.length - limit} қалды`, `Show more, ${shown.length - limit} left`)}
          </button>
        )}
      </div>
    </div>
  )
}

