import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, IconButton } from '@/components/ui/Button'
import { useI18n } from '@/locales'
import { studyCopy } from './copy'

export function PeriodHeader({ title, onPrev, onNext, onToday, right }: { title: string; onPrev: () => void; onNext: () => void; onToday: () => void; right?: ReactNode }) {
  const { locale } = useI18n()
  const w = studyCopy[locale]
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <IconButton label={w.previous} className="border border-line" onClick={onPrev}><ChevronLeft className="size-5" /></IconButton>
      <IconButton label={w.next} className="border border-line" onClick={onNext}><ChevronRight className="size-5" /></IconButton>
      <Button variant="outline" size="sm" onClick={onToday}>{w.today}</Button>
      <h2 className="text-lg font-semibold sm:ml-2 sm:text-xl">{title}</h2>
    </div>{right}
  </div>
}

export function Stats({ items }: { items: { label: string; value: ReactNode; color?: string }[] }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {items.map(i => <div key={i.label} className="rounded-[10px] border border-line bg-surface p-4">
      <p className="text-sm text-muted">{i.label}</p><p className={'mt-1 text-2xl font-semibold tabular ' + (i.color ?? '')}>{i.value}</p>
    </div>)}
  </div>
}