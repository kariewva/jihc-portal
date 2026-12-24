import { useState } from 'react'
import { isoDay } from '@/core/kit'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { clockNow } from '@/utils/clock'
import { Attach, FULL_FORM, useAct, useL } from './ui'

/** The reason of an absence; the curator decides */
export function ExcuseForm({ studentId, onClose, onDone }: { studentId?: string; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct(onDone)
  const [from, setFrom] = useState(isoDay(clockNow()))
  const [to, setTo] = useState(isoDay(clockNow()))
  const [reason, setReason] = useState('')
  const [file, setFile] = useState<{ id: string; name: string }>()
  return (
    <Modal open onClose={onClose} title={L('Причина пропуска', 'Сабақ босату себебі', 'Reason for an absence')} description={L('Куратор получит её сразу', 'Куратор бірден алады', 'The curator gets it at once')}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('sendExcuse', { studentId, from, to, reason, fileId: file?.id }, L('Отправлено куратору', 'Кураторға жіберілді', 'Sent to the curator'))) onClose() }}>
        <div className={FULL_FORM}>
          <Field label={L('С', 'Бастап', 'From')} htmlFor="ex-from"><Input id="ex-from" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={L('По', 'Дейін', 'To')} htmlFor="ex-to"><Input id="ex-to" type="date" required value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <Field label={L('Причина', 'Себебі', 'Reason')} htmlFor="ex-why"><Input id="ex-why" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Attach label={L('Приложить справку', 'Анықтама тіркеу', 'Attach a note')} name={file?.name} onDone={(id, name) => setFile({ id, name })} />
        <Button type="submit" className="w-full" loading={busy}>{L('Отправить', 'Жіберу', 'Send')}</Button>
      </form>
    </Modal>
  )
}
export function useExcuseStatus() {
  const L = useL()
  return { pending: [L('На рассмотрении', 'Қаралуда', 'Under review'), 'primary'], accepted: [L('Уважительная', 'Дәлелді', 'Accepted'), 'success'], rejected: [L('Не принята', 'Қабылданбады', 'Not accepted'), 'error'] } as const
}
