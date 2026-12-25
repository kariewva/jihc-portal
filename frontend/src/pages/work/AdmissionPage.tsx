import { useState } from 'react'
import type { ApplicationRow } from '@/core/db'
import { DOC_KINDS } from '@/core/ops/people'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/components/ui/Toast'
import { useLabels } from '@/features/work/labels'
import { Actions, FileLink, Loaded, Row, Rows, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'

export default function AdmissionPage() {
  const L = useL()
  const labels = useLabels()
  const { day } = useFormat()
  const toast = useToast()
  const state = useOp('applications')
  const { act, busy } = useAct(state.reload)
  const [tab, setTab] = useState<'review' | 'accepted' | 'other'>('review')
  const [open, setOpen] = useState<string | null>(null)
  const [order, setOrder] = useState<string | null>(null)
  const status: Record<ApplicationRow['status'], [string, Tone]> = {
    draft: ['', 'neutral'], review: [L('На проверке', 'Тексеруде', 'Under review'), 'primary'], returned: [L('Возвращена', 'Қайтарылды', 'Returned'), 'warning'], accepted: [L('Принята', 'Қабылданды', 'Accepted'), 'success'], rejected: [L('Отклонена', 'Бас тартылды', 'Declined'), 'error'], enrolled: [L('Зачислен', 'Оқуға қабылданды', 'Enrolled'), 'success'],
  }
  return (
    <Loaded state={state}>
      {(rows) => {
        const list = { review: rows.filter((r) => r.status === 'review'), accepted: rows.filter((r) => r.status === 'accepted'), other: rows.filter((r) => !['review', 'accepted'].includes(r.status)) }
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={tab} onChange={setTab} items={[{ value: 'review', label: L('Проверить', 'Тексеру', 'To check'), count: list.review.length }, { value: 'accepted', label: L('Приняты', 'Қабылданғандар', 'Accepted'), count: list.accepted.length }, { value: 'other', label: L('Остальные', 'Қалғандары', 'Others') }]} />
              <Button size="sm" disabled={!list.accepted.length} onClick={() => setOrder('')}>{L('Зачислить по приказу', 'Бұйрық бойынша қабылдау', 'Enrol by order')}</Button>
            </div>
            <div>
              {!list[tab].length && <p className="py-3 text-[15px] text-muted">{L('Анкет нет', 'Сауалнамалар жоқ', 'No forms')}</p>}
              {list[tab].length > 0 && <Table stack head={[L('Абитуриент', 'Талапкер', 'Applicant'), L('Специальность', 'Мамандық', 'Specialty'), L('Форма обучения', 'Оқу түрі', 'Funding'), L('Школа', 'Мектеп', 'School'), L('Подана', 'Берілген күні', 'Sent'), '']}>
                {list[tab].map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.fullName}</td><td>{a.specialty}</td><td>{labels.funding[a.funding]}</td><td className="text-muted">{a.school}</td><td className="text-muted">{day(a.submittedAt)}</td>
                    <Actions>
                      {tab === 'other' && <Badge tone={status[a.status][1]}>{status[a.status][0]}</Badge>}
                      <Button size="sm" variant="secondary" onClick={() => setOpen(a.id)}>{tab === 'review' ? L('Проверить', 'Тексеру', 'Check') : L('Открыть', 'Ашу', 'Open')}</Button>
                    </Actions>
                  </tr>
                ))}
              </Table>}
            </div>
            {open && <Review id={open} onClose={() => setOpen(null)} onDone={state.reload} />}
            <Modal open={order !== null} onClose={() => setOrder(null)} size="sm" title={L(`Зачислить: ${list.accepted.length}`, `Қабылдау: ${list.accepted.length}`, `Enrol: ${list.accepted.length}`)} description={L('Все принятые станут студентами первого курса своей специальности', 'Қабылданғандардың бәрі өз мамандығының бірінші курс студенттері болады', 'Everyone accepted becomes a first-year student of their specialty')}>
              <form className="space-y-4" onSubmit={async (e) => {
                e.preventDefault()
                const r = await act('enrol', { orderNo: order ?? '' })
                if (r) { toast({ kind: 'success', title: L('Зачислены', 'Қабылданды', 'Enrolled'), text: r.placed.map((p) => `${p.fullName} ${p.groupName}`).join(', ') }); setOrder(null) }
              }}>
                <Field label={L('Номер приказа', 'Бұйрық нөмірі', 'Order number')} htmlFor="ad-order"><Input id="ad-order" required value={order ?? ''} onChange={(e) => setOrder(e.target.value)} /></Field>
                <Button type="submit" loading={busy}>{L('Зачислить', 'Қабылдау', 'Enrol')}</Button>
              </form>
            </Modal>
          </div>
        )
      }}
    </Loaded>
  )
}
function Review({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { dayFull } = useFormat()
  const state = useOp('application', { id })
  const { act, busy } = useAct(onDone)
  const [comment, setComment] = useState('')
  const decide = async (status: 'accepted' | 'returned' | 'rejected') => { if (await act('decideApplication', { id, status, comment }, L('Решение отправлено', 'Шешім жіберілді', 'Decision sent'))) onClose() }
  return (
    <Modal open onClose={onClose} size="lg" title={state.data?.fullName ?? '…'} description={state.data?.specialty}
      footer={state.data?.status === 'review' && <><Button variant="ghost" disabled={busy || comment.trim().length < 3} onClick={() => decide('rejected')}>{L('Отклонить', 'Бас тарту', 'Decline')}</Button><Button variant="outline" disabled={busy || comment.trim().length < 3} onClick={() => decide('returned')}>{L('Вернуть', 'Қайтару', 'Return')}</Button><Button loading={busy} disabled={DOC_KINDS.some((k) => !state.data?.documents[k]?.original)} onClick={() => decide('accepted')}>{L('Принять', 'Қабылдау', 'Accept')}</Button></>}>
      <Loaded state={state}>
        {(a) => (
          <div className="space-y-6">
            <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2">
              {[[L('ИИН', 'ЖСН', 'IIN'), a.iin], [L('Дата рождения', 'Туған күні', 'Birth date'), dayFull(a.birthDate)], [L('Телефон', 'Телефон', 'Phone'), a.phone], [L('Адрес', 'Мекенжай', 'Address'), a.address], [L('Школа', 'Мектеп', 'School'), a.school], [L('Форма обучения', 'Оқу түрі', 'Funding'), labels.funding[a.funding]], [L('Родитель', 'Ата-ана', 'Parent'), a.parentName], [L('Телефон родителя', 'Ата-ана телефоны', 'Parent’s phone'), a.parentPhone]].map(([k, v]) => <div key={k}><dt className="text-[12.5px] text-muted">{k}</dt><dd className="wrap-anywhere font-medium">{v || '—'}</dd></div>)}
            </dl>
            <div>
              <h3 className="mb-2 text-[14px] font-semibold">{L('Документы', 'Құжаттар', 'Documents')}</h3>
              <Rows>
                {DOC_KINDS.map((k) => {
                  const d = a.documents[k]
                  return (
                    <Row key={k} title={labels.doc[k]} meta={!d && L('Не приложен', 'Тіркелмеген', 'Not attached')}>
                      {d && !d.fileId.startsWith('demo-') && <FileLink id={d.fileId} label={L('Копия', 'Көшірме', 'Copy')} />}
                      {d && (a.status === 'review' ? <Checkbox checked={d.original} onChange={async (original) => { const r = await act('markOriginal', { id, kind: k, original }); if (r) state.setData(r) }} label={L('Видел оригинал', 'Түпнұсқасын көрдім', 'Original seen')} /> : d.original && <Badge tone="success">{L('Оригинал', 'Түпнұсқа', 'Original')}</Badge>)}
                    </Row>
                  )
                })}
              </Rows>
            </div>
            {a.status === 'review' ? <Field label={L('Комментарий, если возвращаете или отклоняете', 'Қайтарсаңыз немесе бас тартсаңыз, пікір', 'Comment, if you return or decline')} htmlFor="ad-note"><Input id="ad-note" value={comment} onChange={(e) => setComment(e.target.value)} /></Field> : a.comment && <p className="text-[14px]">{a.comment}</p>}
          </div>
        )}
      </Loaded>
    </Modal>
  )
}
