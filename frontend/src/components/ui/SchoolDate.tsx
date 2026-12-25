import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useI18n } from '@/locales'
import { weekdayShort } from '@/locales/enums'
import { addDays, cn, formatDate, fromISODate, startOfWeek, toISODate } from '@/utils'
import { isSchoolDay } from '@/utils/schoolDays'
import { Modal } from './Modal'

export function SchoolDate({ id, value, onChange }: {
  id: string; value: string; onChange: (value: string) => void
}) {
  const { t, locale } = useI18n()
  const [month, setMonth] = useState<Date | null>(null)
  const label = (d: Date | string) => formatDate(d, locale, { month: 'long', year: 'numeric' })
  return <>
    <button id={id} type="button" aria-haspopup="dialog" onClick={() => {
      const d = fromISODate(value)
      setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
    }} className="flex h-11 w-full items-center justify-between rounded-[10px] border border-[#c3cddb] bg-surface px-3 text-[15px]">
      {formatDate(value, locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
      <CalendarDays className="size-4 text-muted" />
    </button>
    {month && <Modal open title={t.ui.date} size="sm" onClose={() => setMonth(null)}>
      <div className="flex items-center justify-between">
        {[-1, 1].map(n => {
          const next = new Date(month.getFullYear(), month.getMonth() + n, 1)
          const Icon = n < 0 ? ChevronLeft : ChevronRight
          return <button key={n} type="button" aria-label={label(next)} onClick={() => setMonth(next)}
            className={cn('grid size-10 place-items-center rounded-[8px] hover:bg-line-soft', n > 0 && 'order-last')}>
            <Icon className="size-4" />
          </button>
        })}
        <strong aria-live="polite">{label(month)}</strong>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center text-sm">
        {weekdayShort[locale].map(day => <span key={day} className="pb-2 text-xs text-muted">{day}</span>)}
        {Array.from({ length: 42 }, (_, i) => {
          const d = addDays(startOfWeek(month), i)
          const iso = toISODate(d)
          if (d.getMonth() !== month.getMonth()) return <span key={iso} />
          return <button key={iso} type="button" disabled={!isSchoolDay(iso)} aria-pressed={iso === value}
            aria-label={formatDate(d, locale, { dateStyle: 'full' })}
            onClick={() => { onChange(iso); setMonth(null) }}
            className={cn('h-10 rounded-lg disabled:cursor-not-allowed disabled:bg-bg disabled:text-faint',
              iso === value ? 'bg-primary text-white' : 'enabled:hover:bg-line-soft')}>{d.getDate()}</button>
        })}
      </div>
    </Modal>}
  </>
}
