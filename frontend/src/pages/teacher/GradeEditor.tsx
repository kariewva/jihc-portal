import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ApiError } from '@/core/errors'
import { useI18n } from '@/locales'
import { formatDate } from '@/utils'
import { cellKey, changeGrade, type Cell, type Changes } from './journalChanges'

import { labels } from './gradeLabels'

export function GradeEditor({ cell, changes, close, save }: {
  cell: Cell; changes: Changes; close: () => void; save: (next: Changes, score: number, reason: string) => void | Promise<void>
}) {
  const { t, locale } = useI18n()
  const l = labels[locale]
  const [value, setValue] = useState(String(cell.grade ?? ''))
  const [reason, setReason] = useState('')
  const [failed, setFailed] = useState('')
  const [saving, setSaving] = useState(false)
  const history = changes[cellKey(cell.studentId, cell.date)] ?? []
  const title = cell.grade === null ? l.add : l.edit
  return (
    <Modal open size="sm" title={title} description={cell.name + ' · ' + formatDate(cell.date, locale)} onClose={close}>
      <form className="space-y-4 text-[15px]" onSubmit={async e => {
        e.preventDefault()
        const next = changeGrade(changes, cell, value, reason)
        if (!next) return
        setSaving(true)
        try {
          await save(next, Number(value), reason.trim())
        } catch (err) {
          setFailed(err instanceof ApiError ? err.message : l.error)
          setSaving(false)
          return
        }
        close()
      }}>
        <label className="grid gap-2">{title} · 0–100
          <Input required type="number" min={0} max={100} step={1} value={value} onChange={e => setValue(e.target.value)} />
        </label>
        {cell.grade !== null && <label className="grid gap-2">{l.reason}
          <Input required maxLength={250} value={reason} onChange={e => setReason(e.target.value)} />
        </label>}
        {failed && <p role="alert" className="text-error">{failed}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close}>{t.common.cancel}</Button>
          <Button type="submit" loading={saving} disabled={!value || Number(value) === cell.grade || (cell.grade !== null && !reason.trim())}>{t.common.save}</Button>
        </div>
      </form>
      {!!history.length && <section className="mt-5 space-y-3 border-t border-line pt-4 text-[15px]">
        <h3 className="font-semibold">{l.history}</h3>
        {history.map(entry => <div key={entry.at} className="border-b border-line-soft pb-3">
          <div className="flex justify-between gap-2">
            <strong>{entry.before ?? '—'} → {entry.score}</strong>
            <time className="text-[14px] text-muted" dateTime={entry.at}>{formatDate(entry.at, locale, {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})}</time>
          </div>
          {entry.reason && <p className="mt-1 break-words text-muted">{entry.reason}</p>}
        </div>)}
      </section>}
    </Modal>
  )
}
