import { useState } from 'react'
import type { YearResult } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { yearService } from '@/services/year.service'
import { Section, Table } from '@/features/work/ui'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { fmt, formatDate } from '@/utils'

export default function AdminYearPage() {
  const { t, locale } = useI18n()
  const toast = useToast()
  const preview = useAsync(() => yearService.getPreview(), [])
  const [asking, setAsking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<YearResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const p = preview.data
  const moving = p?.groups.filter((g) => !g.graduates) ?? []
  const leaving = p?.groups.filter((g) => g.graduates) ?? []

  const apply = async () => {
    setSaving(true)
    setError(null)
    try {
      const r = await yearService.applyTransition()
      setResult(r)
      setAsking(false)
      toast({ kind: 'success', title: fmt(t.year.doneTitle, { year: r.toYear }) })
      preview.reload()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSaving(false)
    }
  }

  if (!p) {
    return <SkeletonRows rows={5} />
  }

  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">{fmt(t.year.title, { year: p.toYear })}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">{t.year.intro}</p>
        <p className="mt-2 text-[15px] text-muted">{t.year.firstYears}</p>
      </div>

      {p.done ? (
        <div>
          <p className="text-[15px] font-semibold text-success">{fmt(t.year.doneTitle, { year: p.toYear })}</p>
          <p className="mt-1 text-[15px] text-muted">{t.year.doneText}</p>
        </div>
      ) : (
        <Section title={t.nav.groups} hint={t.year.graduatesHint}>
          <Table stack head={[t.year.group, t.year.specialty, t.year.next, t.year.students]}>
            {p.groups.map((g) => (
              <tr key={g.groupId}>
                <td>
                  <span className="font-semibold">{g.name}</span>
                  <span className="ml-2 text-muted">{fmt(t.year.courseShort, { n: g.course })}</span>
                </td>
                <td>{g.specialty}</td>
                <td>
                  {g.graduates ? (
                    <Badge tone="warning">{t.year.archive}</Badge>
                  ) : (
                    <>
                      <span className="font-semibold">{g.nextName}</span>
                      <span className="ml-2 text-muted">{fmt(t.year.courseShort, { n: g.nextCourse })}</span>
                    </>
                  )}
                </td>
                <td className="tabular">
                  {g.studentsCount}
                  <span className="sm:hidden"> {t.dashboard.students}</span>
                </td>
              </tr>
            ))}
          </Table>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button onClick={() => setAsking(true)} disabled={!p.open}>
              {t.year.apply}
            </Button>
            {!p.open && <p className="text-[14px] text-muted">{fmt(t.year.closed, { date: formatDate(p.opensOn, locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>}
          </div>
        </Section>
      )}

      {result && (
        <Section title={t.year.resultTitle}>
          <ul className="flex flex-wrap gap-x-8 gap-y-2 pt-3 text-[15px]">
            {result.moved.map((m) => (
              <li key={m.from}>
                {m.from} → <b className="font-semibold">{m.to}</b>
              </li>
            ))}
            {result.graduated.map((n) => (
              <li key={n} className="text-warning">
                {n}: {t.year.graduated}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {p.archived.length > 0 && (
        <Section title={t.year.archived}>
          <p className="pt-3 text-[15px] text-muted">{p.archived.map((a) => `${a.name} (${a.year})`).join(', ')}</p>
        </Section>
      )}

      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title={fmt(t.year.confirmTitle, { year: p.toYear })}
        description={fmt(t.year.confirmText, {
          moved: moving.map((g) => `${g.name} → ${g.nextName}`).join(', ') || t.year.none,
          graduated: leaving.map((g) => g.name).join(', ') || t.year.none,
        })}
        footer={
          <>
            <Button variant="outline" onClick={() => setAsking(false)}>
              {t.common.cancel}
            </Button>
            <Button onClick={apply} loading={saving}>
              {t.year.confirm}
            </Button>
          </>
        }
      >
        {error && <p className="text-[14px] font-medium text-error">{error}</p>}
      </Modal>
    </div>
  )
}
