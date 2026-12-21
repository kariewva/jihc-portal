import { useRef, useState, type KeyboardEvent } from 'react'
import { ArrowLeft, ArrowRight, Eraser, Keyboard, Wand2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Checkbox } from '@/components/ui/Input'
import { SkeletonRows, ErrorState } from '@/components/ui/Feedback'
import { Avatar } from '@/components/shared/Avatar'
import { cn, fmt } from '@/utils'
import { useI18n } from '@/locales'
import { rowIssue, type GradeSyncState } from './useGradeSync'

export function StepGrades({ s }: { s: GradeSyncState }) {
  const { t } = useI18n()
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const [onlyEmpty, setOnlyEmpty] = useState(false)
  const [bulk, setBulk] = useState('')
  const max = s.params.maxScore

  const focusRow = (i: number) => {
    const el = refs.current[i]
    if (el) {
      el.focus()
      el.select()
    }
  }

  const onKey = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault()
      focusRow(e.shiftKey ? i - 1 : i + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      focusRow(i - 1)
    }
  }

  const visible = s.rows.map((r, i) => ({ r, i })).filter(({ r }) => !onlyEmpty || rowIssue(r, max) !== null)
  const canContinue = s.stats.filled > 0 && s.stats.invalid === 0

  if (s.rosterError) {
    return (
      <ErrorState message={t.shell.rosterError} onRetry={s.retryRoster} />
    )
  }

  return (
    <div>
      {/* toolbar */}
      <div className="mb-4 flex flex-col gap-3 rounded-[14px] border border-line-soft bg-bg/70 p-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-[11px] border border-line bg-surface p-1">
            <input
              value={bulk}
              onChange={(e) => setBulk(e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
              placeholder={t.sync.score}
              inputMode="numeric"
              aria-label={t.sync.bulkScore}
              className="tabular h-8 w-16 rounded-[8px] px-2 text-center text-[14px] outline-none focus:bg-ice"
            />
            <Button
              size="sm"
              variant="secondary"
              className="h-8"
              icon={<Wand2 className="size-3.5" />}
              disabled={bulk === '' || Number(bulk) > max}
              onClick={() => s.setRows((rs) => rs.map((r) => (r.score === null ? { ...r, score: Number(bulk) } : r)))}
            >
              {t.sync.fillEmpty}
            </Button>
          </div>
          <Button size="sm" variant="ghost" icon={<Eraser className="size-4" />} onClick={() => s.setRows((rs) => rs.map((r) => ({ ...r, score: null, comment: '' })))}>
            {t.sync.clear}
          </Button>
          <Checkbox checked={onlyEmpty} onChange={setOnlyEmpty} label={<span className="text-[13px]">{t.sync.onlyEmpty}</span>} className="ml-1 items-center" />
        </div>
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-1 text-[12.5px] text-muted">
          <Keyboard className="size-4 text-faint" />
          <kbd className="rounded border border-line bg-surface px-1.5 text-[11px]">Enter</kbd> {t.sync.keysNext}
          <kbd className="rounded border border-line bg-surface px-1.5 text-[11px]">Shift+Enter</kbd> {t.sync.keysPrev}
        </p>
      </div>

      {/* header */}
      <div className="hidden grid-cols-[44px_minmax(0,1.4fr)_120px_minmax(0,1fr)_110px] gap-3 border-b border-line px-3 pb-2.5 text-[12px] font-semibold tracking-wide text-faint uppercase md:grid">
        <span>№</span>
        <span>{t.journal.fullName}</span>
        <span>{fmt(t.sync.gradeOf, { n: max })}</span>
        <span>{t.ui.comment}</span>
        <span className="text-right">{t.ui.status}</span>
      </div>

      {s.loadingStudents ? (
        <SkeletonRows rows={6} className="p-3" />
      ) : (
        <ul className="divide-y divide-line-soft">
          {visible.map(({ r, i }) => {
            const issue = rowIssue(r, max)
            return (
              <li
                key={r.studentId}
                className={cn(
                  'grid grid-cols-[32px_minmax(0,1fr)_96px] items-center gap-x-3 gap-y-2 px-3 py-2.5 transition-colors focus-within:bg-ice/50 md:grid-cols-[44px_minmax(0,1.4fr)_120px_minmax(0,1fr)_110px]',
                  issue === 'invalid' && 'bg-error-soft/40',
                )}
              >
                <span className="tabular text-[13px] text-faint">{i + 1}</span>
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={r.fullName} size={30} className="hidden sm:inline-flex" />
                  <span className="truncate text-[14px] font-medium text-ink">{r.fullName}</span>
                </span>
                <input
                  ref={(el) => {
                    refs.current[i] = el
                  }}
                  value={r.score ?? ''}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d]/g, '').slice(0, 3)
                    s.updateRow(i, { score: v === '' ? null : Number(v) })
                  }}
                  onKeyDown={onKey(i)}
                  onFocus={(e) => e.target.select()}
                  inputMode="numeric"
                  aria-label={`${t.ui.grade}: ${r.fullName}`}
                  aria-invalid={issue === 'invalid'}
                  placeholder="—"
                  className={cn(
                    'tabular h-10 w-full rounded-[10px] border bg-surface text-center text-[15px] font-semibold outline-none transition-[border-color,box-shadow] focus:ring-4',
                    issue === 'invalid'
                      ? 'border-error text-error focus:ring-error/10'
                      : 'border-line focus:border-bright focus:ring-bright/12',
                  )}
                />
                <input
                  value={r.comment}
                  onChange={(e) => s.updateRow(i, { comment: e.target.value })}
                  placeholder={t.ui.comment}
                  aria-label={`${t.ui.comment}: ${r.fullName}`}
                  className="col-span-2 col-start-2 h-10 w-full rounded-[10px] border border-transparent bg-bg px-3 text-[13.5px] outline-none placeholder:text-faint hover:border-line focus:border-bright focus:bg-surface md:col-span-1 md:col-start-auto"
                />
                <span className="hidden justify-end md:flex">
                  {issue === null ? (
                    <Badge tone="success" dot>
                      {t.sync.ready}
                    </Badge>
                  ) : issue === 'invalid' ? (
                    <Badge tone="error" dot>
                      0–{max}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">{t.sync.empty}</Badge>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-5 flex flex-col-reverse gap-3 border-t border-line-soft pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" icon={<ArrowLeft className="size-4" />} onClick={() => s.setStep('params')}>
          {t.sync.steps.params}
        </Button>
        <div className="flex items-center gap-3">
          {s.stats.invalid > 0 && <span className="text-[13px] font-medium text-error">{fmt(t.sync.fixCount, { n: s.stats.invalid })}</span>}
          <Button disabled={!canContinue} iconRight={<ArrowRight className="size-4" />} onClick={() => s.setStep('platforms')}>
            {t.sync.toPlatforms}
          </Button>
        </div>
      </div>
    </div>
  )
}
