import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { ApiError } from '@/core/errors'
import { useI18n } from '@/locales'
import { formatDate } from '@/utils'
import { labels } from './gradeLabels'
import { kinds, initialWork, workLabels, type Work, type Works } from './work'

export function WorkEditor({ date, works, close, save }: {
  date: string; works: Works; close: () => void; save: (next: Works, work: Work) => void | Promise<void>
}) {
  const { t, locale } = useI18n()
  const l = workLabels[locale]
  const [draft, setDraft] = useState(works[date] ?? initialWork)
  const [failed, setFailed] = useState('')
  const [saving, setSaving] = useState(false)
  return (
    <Modal open size="sm" title={l.title} description={formatDate(date, locale)} onClose={close}>
      <form className="space-y-4 text-sm" onSubmit={async event => {
        event.preventDefault()
        const next = { ...works, [date]: draft }
        setSaving(true)
        try {
          await save(next, draft)
        } catch (err) {
          setFailed(err instanceof ApiError ? err.message : labels[locale].error)
          setSaving(false)
          return
        }
        close()
      }}>
        <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
          <label className="grid gap-2">{l.type}
            <Select value={draft.kind} onChange={e => setDraft({ ...draft, kind: e.target.value as Work['kind'] })}>
              {kinds.map(k => <option key={k} value={k}>{l[k]}</option>)}
            </Select>
          </label>
          <label className="grid gap-2">{l.weight}
            <Select value={draft.weight} onChange={e => setDraft({ ...draft, weight: Number(e.target.value) })}>
              {Array.from({ length: 10 }, (_, i) => <option key={i} value={i+1}>×{i+1}</option>)}
            </Select>
          </label>
        </div>
        <div className="rounded-xl bg-ice p-4 leading-relaxed text-deep">
          <p>{l.formula}</p>
          <p className="mt-2 font-semibold tabular">(60 × 1 + 90 × {draft.weight}) / {1 + draft.weight} = {Number(((60 + 90 * draft.weight) / (1 + draft.weight)).toFixed(1))}</p>
        </div>
        {failed && <p role="alert" className="text-error">{failed}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>{t.common.cancel}</Button>
          <Button type="submit" loading={saving}>{t.common.save}</Button>
        </div>
      </form>
    </Modal>
  )
}
