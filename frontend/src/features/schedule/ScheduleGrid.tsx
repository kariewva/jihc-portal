import { ArrowRightLeft } from 'lucide-react'
import { useNow } from '@/hooks/useNow'
import { useI18n } from '@/locales'
import { cn, minutesOf, nowMinutes, toISODate } from '@/utils'
import type { Lesson } from '@/types'
import { gridBlocks, GRID_END, GRID_START, lunchWindow, PERIODS, position, type GridBlock } from './grid'

export interface ScheduleRow { key: string; label: string; sub?: string; date: string; course?: number; lessons: Lesson[]; onClick?: () => void }

export function ScheduleGrid({ rows, showGroup, onLesson }: { rows: ScheduleRow[]; showGroup?: boolean; onLesson: (b: GridBlock) => void }) {
  const { t, locale } = useI18n()
  const now = useNow(15000)
  const today = toISODate(now)
  const current = nowMinutes(now)
  const minute = locale === 'en' ? 'min' : 'мин'
  return (
    <div className="overflow-x-auto border-y border-ink bg-surface" tabIndex={0} aria-label={t.schedule.week}>
      <div className="min-w-[840px]">
        <div className="flex border-b border-line">
          <div className="w-[84px] shrink-0" />
          <div className="relative h-[50px] flex-1">
            {PERIODS.map(([n, start, end]) => (
              <div key={start} className="absolute top-0 bottom-0 flex flex-col items-center justify-center border-l border-line-soft text-center"
                style={{ left: position(start) + '%', width: position(end) - position(start) + '%' }}>
                <span className="text-[14px] font-semibold text-ink">{n}</span>
                <span className="tabular text-[12px] text-muted">{start}</span>
              </div>
            ))}
          </div>
        </div>
        {rows.map(row => {
          const blocks = gridBlocks(row.lessons)
          const lanes = Math.max(1, ...blocks.map(b => b.lane + 1))
          const isToday = row.date === today
          const lunch = row.course ? lunchWindow(row.course) : undefined
          return (
            <div key={row.key} className={cn('flex border-b border-line last:border-b-0', isToday && 'bg-[#f7faff]')}>
              <div className={cn('flex w-[84px] shrink-0 flex-col justify-center pr-2')}>
                {row.onClick ? (
                  <button onClick={row.onClick} className="rounded-md px-1 py-2 text-left hover:bg-light focus-visible:outline-primary">
                    <span className={cn('block text-[15px] font-semibold', isToday && 'text-primary')}>{row.label}</span>
                    {row.sub && <span className="block text-[13px] text-muted">{row.sub}</span>}
                  </button>
                ) : <><span className="text-[15px] font-semibold">{row.label}</span>{row.sub && <span className="text-[13px] text-muted">{row.sub}</span>}</>}
              </div>
              <div className="relative flex-1" style={{ height: Math.max(94, lanes * 78 + 8) }}>
                {PERIODS.map(([, start, end]) => (
                  <div key={start} aria-hidden className="absolute inset-y-0 border-l border-line-soft"
                    style={{ left: position(start) + '%', width: position(end) - position(start) + '%' }} />
                ))}
                {lunch && (
                  <div className="absolute inset-y-0 flex flex-col items-center justify-center gap-1 bg-[#f5f7fa] text-center text-muted"
                    style={{ left: position(lunch.start) + '%', width: position(lunch.end) - position(lunch.start) + '%' }}
                    title={`${lunch.start}–${lunch.end}`}>
                                        <span className="text-[13px]">{t.schedule.lunchNow}</span>
                    <span className="text-[12px]">{minutesOf(lunch.end) - minutesOf(lunch.start)} {minute}</span>
                  </div>
                )}
                {blocks.map(b => {
                  const l = b.lessons[0]
                  const active = isToday && !l.cancelled && b.lessons.some(x => (x.halves?.length ? x.halves : [x]).some(s => current >= minutesOf(s.start) && current < minutesOf(s.end))) && current >= minutesOf(b.start) && current < minutesOf(b.end)
                  return (
                    <button key={l.id + b.start} type="button" onClick={() => onLesson(b)}
                      aria-label={`${l.subject}, ${b.start}–${b.end}, ${l.teacher}, ${t.common.room} ${l.room}`}
                      title={`${l.subject}\n${b.start}–${b.end}\n${l.teacher} · ${l.room}`}
                      className={cn('absolute flex min-w-0 flex-col justify-between overflow-hidden rounded-[6px] bg-[#e9f0fb] px-2 py-1.5 text-left text-ink hover:bg-[#dbe7fa] focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-primary', active && 'z-[2] bg-primary! text-white!', l.cancelled && 'opacity-60 line-through')}
                      style={{ left: `calc(${position(b.start)}% + 2px)`, width: `calc(${position(b.end) - position(b.start)}% - 4px)`, top: b.lane * 78 + 5, height: lanes === 1 ? 84 : 74}}>
                      <span className="flex min-w-0 items-start gap-1">
                        <span className="line-clamp-2 text-[13px] leading-[1.2] font-semibold">{l.subject}</span>
                        {l.substitution && <ArrowRightLeft className="size-3 shrink-0 text-warning" />}
                      </span>
                      <span className="block truncate text-[12px] leading-tight opacity-75">{showGroup ? l.groupName : l.teacher}</span>
                      <span className="block truncate text-[12px] leading-tight opacity-75">{l.room}</span>
                    </button>
                  )
                })}
                {!blocks.length && <span className="absolute top-1/2 left-[12px] -translate-y-1/2 text-xs text-muted">{t.dashboard.noLessons}</span>}
                {isToday && current >= GRID_START && current <= GRID_END && <span aria-hidden className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-primary" style={{ left: position(current) + '%' }}><span className="absolute top-0 -left-[3px] size-2 rounded-full bg-primary" /></span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
