/* oxlint-disable react/only-export-components */
import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { REMIND_DAYS, type AccountRow } from '@/core/ops/payments'
import { isoDay, plusDays } from '@/core/kit'
import { useLabels } from '@/features/work/labels'
import { useL } from '@/features/work/ui'
import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { clockNow } from '@/utils/clock'

/** how soon the oldest unpaid charge has to be paid */
export type When = 'overdue' | 'soon' | 'later'
export const WHENS: When[] = ['overdue', 'soon', 'later']
export function whenOf(r: AccountRow): When | null {
  if (!r.debt) return null
  if (r.status === 'overdue') return 'overdue'
  return r.dueDate! <= plusDays(isoDay(clockNow()), REMIND_DAYS) ? 'soon' : 'later'
}

/** a sum without the sign: the column or the line next to it names the currency */
export const sum = (n: number) => new Intl.NumberFormat('ru-RU').format(n)

export function useWords() {
  const L = useL()
  const { locale } = useI18n()
  const ru = (n: number, one: string, few: string, many: string) => ({ one, few, many })[new Intl.PluralRules('ru').select(n) as 'one' | 'few' | 'many'] ?? many
  return {
    students: (n: number) => (locale === 'ru' ? `${n} ${ru(n, 'студент', 'студента', 'студентов')}` : L('', `${n} студент`, `${n} ${n === 1 ? 'student' : 'students'}`)),
    /** «напомнить 14 студентам» */
    toStudents: (n: number) => (locale === 'ru' ? `${n} ${ru(n, 'студенту', 'студентам', 'студентам')}` : L('', `${n} студентке`, `${n} ${n === 1 ? 'student' : 'students'}`)),
    late: (n: number) => (locale === 'ru' ? `${n} ${ru(n, 'день', 'дня', 'дней')} просрочки` : L('', `${n} күн кешікті`, `${n} ${n === 1 ? 'day' : 'days'} late`)),
    when: {
      overdue: L('Срок прошёл', 'Мерзімі өткен', 'Past the date'),
      soon: L('Срок в ближайшие 7 дней', 'Мерзімі 7 күн ішінде', 'Due within 7 days'),
      later: L('Срок позже', 'Мерзімі кейін', 'Due later'),
    } satisfies Record<When, string>,
  }
}

export function useFilter(rows: AccountRow[]) {
  const [f, setF] = useState({ q: '', group: '', funding: '', dorm: '', status: '' })
  const groups = useMemo(() => [...new Set(rows.map((r) => r.groupName))].sort(), [rows])
  const q = f.q.trim().toLowerCase()
  const shown = rows.filter(
    (r) =>
      (!q || r.fullName.toLowerCase().includes(q) || r.contractNo?.toLowerCase().includes(q)) &&
      (!f.group || r.groupName === f.group) &&
      (!f.funding || r.funding === f.funding) &&
      (!f.dorm || String(r.dorm) === f.dorm) &&
      (!f.status || r.status === f.status),
  )
  return { f, set: (p: Partial<typeof f>) => setF((old) => ({ ...old, ...p })), groups, shown }
}
export type Filter = ReturnType<typeof useFilter>

/** A filter that reads as a word in the line, and turns blue when it narrows the list */
export function Pick({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <span className="relative inline-flex">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          'h-10 max-w-52 [field-sizing:content] appearance-none truncate rounded-[8px] bg-transparent pr-7 pl-2 text-[14px] hover:bg-line-soft',
          value ? 'font-semibold text-deep' : 'text-muted',
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-muted" />
    </span>
  )
}
export function FilterPicks({ filter, status }: { filter: Filter; status?: boolean }) {
  const L = useL()
  const labels = useLabels()
  const { f, set, groups } = filter
  return (
    <div className="-ml-2 flex flex-wrap items-center gap-x-1">
      <Pick label={L('Группа', 'Топ', 'Group')} value={f.group} onChange={(group) => set({ group })}>
        <option value="">{L('Все группы', 'Барлық топтар', 'All groups')}</option>
        {groups.map((g) => (
          <option key={g}>{g}</option>
        ))}
      </Pick>
      <Pick label={L('Форма обучения', 'Оқу түрі', 'Funding')} value={f.funding} onChange={(funding) => set({ funding })}>
        <option value="">{L('Платно и грант', 'Ақылы және грант', 'Paying and grant')}</option>
        <option value="paid">{labels.funding.paid}</option>
        <option value="grant">{labels.funding.grant}</option>
      </Pick>
      <Pick label={L('Общежитие', 'Жатақхана', 'Dormitory')} value={f.dorm} onChange={(dorm) => set({ dorm })}>
        <option value="">{L('Общежитие', 'Жатақхана', 'Dormitory')}</option>
        <option value="true">{L('В общежитии', 'Жатақханада', 'In the dormitory')}</option>
        <option value="false">{L('Не в общежитии', 'Жатақханадан тыс', 'Not in the dormitory')}</option>
      </Pick>
      {status && (
        <Pick label={L('Статус', 'Мәртебе', 'Status')} value={f.status} onChange={(s) => set({ status: s })}>
          <option value="">{L('Любой статус', 'Кез келген мәртебе', 'Any status')}</option>
          {(['overdue', 'due', 'paid'] as const).map((s) => (
            <option key={s} value={s}>
              {labels.pay[s][0]}
            </option>
          ))}
        </Pick>
      )}
    </div>
  )
}
