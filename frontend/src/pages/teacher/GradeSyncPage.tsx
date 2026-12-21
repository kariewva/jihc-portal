import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CloudCheck, RefreshCcw, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { DemoBadge } from '@/components/ui/Badge'
import { Bar } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { fmt, formatTime, round1 } from '@/utils'
import { STEPS, useGradeSync, type Step } from '@/features/integrations/gradeSync/useGradeSync'
import { Stepper } from '@/features/integrations/gradeSync/Stepper'
import { StepParams } from '@/features/integrations/gradeSync/StepParams'
import { StepGrades } from '@/features/integrations/gradeSync/StepGrades'
import { StepPlatforms } from '@/features/integrations/gradeSync/StepPlatforms'
import { StepReview } from '@/features/integrations/gradeSync/StepReview'
import { SyncProgress } from '@/features/integrations/gradeSync/SyncProgress'
import { SyncHistory } from '@/features/integrations/gradeSync/SyncHistory'

export default function GradeSyncPage() {
  const s = useGradeSync()
  const toast = useToast()
  const { t: tr, locale } = useI18n()
  const notified = useRef(false)

  useEffect(() => {
    if (s.restored && !notified.current) {
      notified.current = true
      toast({ kind: 'info', title: tr.sync.draftRestored, text: tr.sync.draftRestoredText })
    }
  }, [s.restored, toast, tr])

  const prevStatus = useRef<string | undefined>(undefined)
  useEffect(() => {
    const st = s.job?.status
    if (st && st !== 'running' && st !== prevStatus.current) {
      if (st === 'completed') {
        s.clearDraft()
        toast({ kind: 'success', title: tr.sync.doneToast, text: tr.sync.doneToastText })
      } else toast({ kind: 'error', title: tr.sync.partialToast, text: tr.sync.partialToastText })
    }
    prevStatus.current = st
  }, [s.job?.status, s, toast, tr])

  const idx = STEPS.indexOf(s.step)
  const canJump = (target: Step) => {
    const t = STEPS.indexOf(target)
    if (s.step === 'sync') return false
    if (t <= idx) return true
    if (s.step === 'params' || s.loadingStudents || s.rosterError) return false
    if (t >= 2 && (s.stats.filled === 0 || s.stats.invalid > 0)) return false
    if (t >= 3 && s.platforms.length === 0) return false
    return true
  }

  return (
    <div className="space-y-5">
      {/* intro */}
      <div className="flex flex-col gap-5">
        <div className="max-w-2xl">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-[10px] bg-accent text-white shadow-glow">
              <RefreshCcw className="size-4" />
            </span>
            <DemoBadge label={tr.common.demo} />
          </div>
          <h2 className="text-[clamp(24px,2.6vw,32px)] font-semibold tracking-[-0.03em]">
            {tr.sync.title} <span className="text-gradient">{tr.sync.both}</span>
          </h2>
          <p className="mt-1.5 text-[14.5px] text-muted">{tr.shell.simulation}</p>
        </div>
        <Stepper step={s.step} onJump={s.setStep} canJump={canJump} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line-soft px-5 py-4 md:px-6">
            <div>
              <p className="text-[12px] font-semibold tracking-wide text-faint uppercase">
                {fmt(tr.sync.stepOf, { n: idx + 1, total: STEPS.length })}
              </p>
              <h3 className="text-[17px] font-semibold tracking-[-0.015em]">{tr.sync.steps[s.step]}</h3>
              <p className="text-[13px] text-muted">{tr.sync.hints[s.step]}</p>
            </div>
            {s.savedAt && s.step !== 'sync' && (
              <span className="hidden items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-[12px] font-medium text-success sm:inline-flex">
                <CloudCheck className="size-3.5" /> {fmt(tr.sync.draftSaved, { time: formatTime(s.savedAt, locale) })}
              </span>
            )}
          </div>
          <div className="p-5 md:p-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={s.step}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                {s.step === 'params' && <StepParams s={s} />}
                {s.step === 'grades' && <StepGrades s={s} />}
                {s.step === 'platforms' && <StepPlatforms s={s} />}
                {s.step === 'review' && <StepReview s={s} />}
                {s.step === 'sync' && <SyncProgress s={s} onNew={s.reset} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </Card>

        <aside className="space-y-5">
          <Card className="p-5">
            <p className="text-[13px] font-semibold text-ink">{tr.sync.sheet}</p>
            <p className="mt-0.5 truncate text-[13px] text-muted">
              {s.subjectName || tr.sync.noSubject}
              {s.groupName && ` · ${s.groupName}`}
            </p>
            <div className="mt-4 flex items-end justify-between">
              <p className="tabular text-[30px] leading-none font-semibold tracking-[-0.03em]">
                {s.stats.filled}
                <span className="text-[16px] font-medium text-faint">/{s.stats.total}</span>
              </p>
              <p className="text-right text-[12.5px] text-muted">
                {tr.sync.avg}
                <br />
                <span className="tabular text-[15px] font-semibold text-ink">{round1(s.stats.avg)}</span>
              </p>
            </div>
            <Bar className="mt-3" value={s.stats.total ? (s.stats.filled / s.stats.total) * 100 : 0} />
            {s.stats.invalid > 0 && <p className="mt-2 text-[12.5px] font-medium text-error">{fmt(tr.sync.invalidCount, { n: s.stats.invalid })}</p>}
            {s.savedAt && s.step !== 'sync' && (
              <Button variant="ghost" size="sm" className="mt-3 -ml-2" icon={<Trash2 className="size-4" />} onClick={() => { if (window.confirm(tr.shell.confirmReset)) s.reset() }}>
                {tr.sync.resetDraft}
              </Button>
            )}
          </Card>
          <SyncHistory items={s.history} />
        </aside>
      </div>
    </div>
  )
}
