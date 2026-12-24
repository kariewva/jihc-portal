/* oxlint-disable react/only-export-components */
import { useRef, useState, type ReactNode } from 'react'
import { Paperclip, Upload } from 'lucide-react'
import type { OpInput, OpName, OpResult } from '@/core/routes'
import { call } from '@/services/core.service'
import { useAsync, type AsyncState } from '@/hooks/useAsync'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useToast } from '@/components/ui/Toast'
import { useI18n } from '@/locales'
import { cn, formatDate } from '@/utils'

/** A phrase of the service screens in three languages, next to where it is used */
export function useL() {
  const { locale } = useI18n()
  return (ru: string, kz: string, en: string) => (locale === 'ru' ? ru : locale === 'kz' ? kz : en)
}
export function useFormat() {
  const { locale } = useI18n()
  return {
    money: (n: number) => `${new Intl.NumberFormat('ru-RU').format(n)} ₸`,
    day: (d?: string) => (d ? formatDate(d, locale, { day: 'numeric', month: 'long' }) : '—'),
    dayFull: (d?: string) => (d ? formatDate(d, locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'),
    moment: (d?: string) => (d ? formatDate(d, locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'),
  }
}

export function useOp<K extends OpName>(name: K, input?: OpInput<K>, skip = false): AsyncState<OpResult<K>> {
  return useAsync(() => (skip ? new Promise<OpResult<K>>(() => {}) : (call as (n: K, i?: OpInput<K>) => Promise<OpResult<K>>)(name, input)), [name, JSON.stringify(input), skip])
}
/** Runs an operation, tells the result in a toast and refreshes the lists */
export function useAct(...after: (() => void)[]) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const act = async <K extends OpName>(name: K, input: OpInput<K>, done?: string): Promise<OpResult<K> | undefined> => {
    setBusy(true)
    try {
      const r = await (call as (n: K, i?: OpInput<K>) => Promise<OpResult<K>>)(name, input)
      if (done) toast({ kind: 'success', title: done })
      after.forEach((f) => f())
      return r
    } catch (e) {
      toast({ kind: 'error', title: e instanceof Error ? e.message : String(e) })
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return { act, busy }
}

export function Section({ title, hint, action, children, className }: { title?: ReactNode; hint?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('min-w-0', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold">{title}</h2>
            {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="px-5 pb-5">{children}</div>
    </Card>
  )
}

/** Loading, error and empty states of a list in one place */
export function Loaded<T>({ state, children, empty }: { state: AsyncState<T>; children: (data: T) => ReactNode; empty?: string }) {
  const { t } = useI18n()
  if (state.error && !state.data) return <ErrorState message={state.error.message || t.common.error} onRetry={state.reload} retryLabel={t.common.retry} />
  if (state.data === undefined) return <SkeletonRows rows={4} />
  if (empty && Array.isArray(state.data) && !state.data.length) return <EmptyState title={empty} />
  return <>{children(state.data)}</>
}

export function Stats({ items }: { items: [label: string, value: ReactNode, note?: string, tone?: 'error' | 'success' | 'warning'][] }) {
  const color = { error: 'text-error', success: 'text-success', warning: 'text-warning' }
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map(([label, value, note, tone]) => (
        <Card key={label} className="p-4">
          <p className="text-[13px] text-muted">{label}</p>
          <p className={cn('tabular mt-1 text-[21px] leading-tight font-semibold sm:text-[24px]', tone && color[tone])}>{value}</p>
          {note && <p className="mt-1 text-[12.5px] text-muted">{note}</p>}
        </Card>
      ))}
    </div>
  )
}

export function Table({ head, children, min = 560 }: { head: ReactNode[]; children: ReactNode; min?: number }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full text-left text-[14px] [&_td]:py-2.5 [&_td]:pr-4 [&_td]:align-middle [&_td:last-child]:pr-0" style={{ minWidth: min }}>
        <thead>
          <tr className="border-b border-line text-[12.5px] text-muted">
            {head.map((h, i) => <th key={i} className="py-2 pr-4 font-medium last:pr-0">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">{children}</tbody>
      </table>
    </div>
  )
}
export function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line-soft">{children}</ul>
}
export function Row({ title, meta, children }: { title: ReactNode; meta?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-52">
        <p className="wrap-anywhere text-[14px] font-medium">{title}</p>
        {meta && <div className="mt-0.5 wrap-anywhere text-[13px] text-muted">{meta}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </li>
  )
}
export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' | 'error' }) {
  return <p className={cn('rounded-[12px] px-3.5 py-2.5 text-[13px] leading-relaxed', { info: 'bg-ice text-deep', warning: 'bg-warning-soft text-warning', error: 'bg-error-soft text-error' }[tone])}>{children}</p>
}

/** Uploads a photo or a PDF and gives back its id */
export function Attach({ label, name, onDone }: { label: string; name?: string; onDone: (id: string, name: string) => void }) {
  const L = useL()
  const input = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const { act, busy } = useAct()
  const pick = async (file?: File) => {
    if (!file) return
    if (file.size > 3 * 1024 * 1024) return toast({ kind: 'error', title: L('Файл больше 3 МБ', 'Файл 3 МБ-тан үлкен', 'The file is larger than 3 MB') })
    const data = await new Promise<string>((ok, no) => {
      const r = new FileReader()
      r.onload = () => ok(String(r.result).split(',')[1] ?? '')
      r.onerror = () => no(r.error)
      r.readAsDataURL(file)
    })
    const f = await act('upload', { name: file.name, mime: file.type, data })
    if (f) onDone(f.id, f.name)
  }
  return (
    <>
      <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label={label} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
      <Button type="button" size="sm" variant="outline" loading={busy} icon={<Paperclip className="size-4" />} onClick={() => input.current?.click()}>
        <span className="max-w-44 truncate">{name ?? label}</span>
      </Button>
    </>
  )
}
/** Picks a table file; the page reads the rows itself */
export function SheetPick({ label, onPick }: { label: string; onPick: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) onPick(e.dataTransfer.files[0]) }}
      className="flex flex-col items-center gap-3 rounded-[14px] border border-dashed border-line p-6 text-center"
    >
      <p className="text-[13.5px] text-muted">{label}</p>
      <input ref={input} type="file" accept=".xlsx,.csv" className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => { if (e.target.files?.[0]) onPick(e.target.files[0]); e.target.value = '' }} />
      <Button type="button" variant="outline" size="sm" icon={<Upload className="size-4" />} onClick={() => input.current?.click()}>.xlsx, .csv</Button>
    </div>
  )
}
/** Opens an attachment in a new tab */
export function FileLink({ id, label }: { id: string; label: string }) {
  const { act, busy } = useAct()
  return (
    <Button size="sm" variant="ghost" loading={busy} icon={<Paperclip className="size-4" />} onClick={async () => {
      const f = await act('file', { id })
      if (!f) return
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], { type: f.mime }))
      window.open(url, '_blank', 'noopener')
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    }}>{label}</Button>
  )
}
export const FULL_FORM = 'grid gap-4 sm:grid-cols-2'
