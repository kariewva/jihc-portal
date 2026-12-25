import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Printer } from 'lucide-react'
import type { CertKind, CertificateRow } from '@/core/db'
import { CERT_KINDS } from '@/core/ops/students'
import type { OpResult } from '@/core/routes'
import type { Locale } from '@/types'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthProvider'
import { ChildPicker } from '@/features/work/ChildPicker'
import { FULL_FORM, Actions, Loaded, Note, Section, Table, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { formatDate } from '@/utils'
import { clockNow } from '@/utils/clock'

const LANGS: Record<Locale, string> = { kz: 'Қазақша', ru: 'Русский', en: 'English' }

/** Students and parents order; the academic office prints and hands out */
export default function CertificatesPage() {
  const { user } = useAuth()
  if (user?.role === 'office') return <Office />
  return user?.role === 'parent' ? <ParentOrders /> : <Orders />
}
function useNames() {
  const L = useL()
  return {
    kind: { study: L('Об обучении', 'Оқитыны туралы', 'Proof of study'), transcript: L('Выписка оценок', 'Бағалар көшірмесі', 'Transcript'), military: L('Для военкомата', 'Әскери комиссариатқа', 'For the military office') } satisfies Record<CertKind, string>,
    status: { new: [L('Готовится', 'Дайындалуда', 'Being prepared'), 'primary'], ready: [L('Можно забрать', 'Алуға болады', 'Ready to collect'), 'success'], issued: [L('Выдана', 'Берілді', 'Handed out'), 'neutral'], rejected: [L('Отказ', 'Бас тартылды', 'Refused'), 'error'] } satisfies Record<CertificateRow['status'], [string, Tone]>,
  }
}
function ParentOrders() {
  const family = useOp('family')
  const [params] = useSearchParams()
  const [picked, setPicked] = useState(params.get('child') ?? '')
  return (
    <Loaded state={family}>
      {(list) => {
        const id = list.some((c) => c.studentId === picked) ? picked : list[0]?.studentId
        return id ? <div className="space-y-5"><ChildPicker list={list} value={id} onChange={setPicked} /><Orders key={id} studentId={id} /></div> : null
      }}
    </Loaded>
  )
}

function Orders({ studentId }: { studentId?: string }) {
  const L = useL()
  const names = useNames()
  const { day } = useFormat()
  const state = useOp('certificates', { studentId })
  const { act, busy } = useAct(state.reload)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<CertKind>('study')
  const [lang, setLang] = useState<Locale>('ru')
  const [copies, setCopies] = useState(1)
  const [place, setPlace] = useState('')
  return (
    <Section title={L('Справки', 'Анықтамалар', 'Certificates')} hint={L('Готовую справку забирают в учебной части', 'Дайын анықтама оқу бөлімінен алынады', 'Collect a ready one at the academic office')} action={<Button size="sm" icon={<Plus className="size-4" />} onClick={() => setOpen(true)}>{L('Заказать', 'Тапсырыс беру', 'Order')}</Button>}>
      <Loaded state={state} empty={L('Вы ещё не заказывали справок', 'Анықтамаға әлі тапсырыс бермедіңіз', 'No certificates yet')}>
        {(rows) => (
          <Table stack head={[L('Справка', 'Анықтама', 'Certificate'), L('Язык', 'Тілі', 'Language'), L('Экземпляров', 'Дана саны', 'Copies'), L('Заказана', 'Тапсырыс күні', 'Ordered'), L('Состояние', 'Күйі', 'Status')]}>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="font-medium">{names.kind[c.kind]}</td><td>{LANGS[c.lang]}</td><td className="tabular max-sm:hidden!">{c.copies}</td><td className="text-muted">{day(c.createdAt)}</td>
                <td><Badge tone={names.status[c.status][1]}>{names.status[c.status][0]}</Badge>{c.note && <p className="text-[14px] text-muted">{c.note}</p>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Loaded>
      <Modal open={open} onClose={() => setOpen(false)} title={L('Заказать справку', 'Анықтамаға тапсырыс', 'Order a certificate')}>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('orderCertificate', { studentId, kind, lang, copies, place }, L('Справка заказана', 'Тапсырыс берілді', 'Ordered'))) setOpen(false) }}>
          <div className={FULL_FORM}>
            <Field label={L('Какая', 'Қандай', 'Which')} htmlFor="ct-kind"><Select id="ct-kind" value={kind} onChange={(e) => setKind(e.target.value as CertKind)}>{CERT_KINDS.map((k) => <option key={k} value={k}>{names.kind[k]}</option>)}</Select></Field>
            <Field label={L('Язык', 'Тілі', 'Language')} htmlFor="ct-lang"><Select id="ct-lang" value={lang} onChange={(e) => setLang(e.target.value as Locale)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label={L('Сколько экземпляров', 'Неше дана', 'Copies')} htmlFor="ct-n"><Select id="ct-n" value={copies} onChange={(e) => setCopies(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select></Field>
            <Field label={L('Куда, если нужно указать', 'Қайда, қажет болса', 'Where to, if needed')} htmlFor="ct-place"><Input id="ct-place" value={place} onChange={(e) => setPlace(e.target.value)} /></Field>
          </div>
          <Button type="submit" className="w-full" loading={busy}>{L('Заказать', 'Тапсырыс беру', 'Order')}</Button>
        </form>
      </Modal>
    </Section>
  )
}

function Office() {
  const L = useL()
  const names = useNames()
  const { day } = useFormat()
  const state = useOp('certificates', {})
  const { act, busy } = useAct(state.reload)
  const [tab, setTab] = useState<'new' | 'ready' | 'past'>('new')
  const [paper, setPaper] = useState<OpResult<'certificateFacts'>>()
  const [refuse, setRefuse] = useState<string | null>(null)
  const [why, setWhy] = useState('')
  const show = async (id: string) => setPaper(await act('certificateFacts', { id }))
  return (
    <Loaded state={state}>
      {(rows) => {
        const list = { new: rows.filter((r) => r.status === 'new'), ready: rows.filter((r) => r.status === 'ready'), past: rows.filter((r) => r.status === 'issued' || r.status === 'rejected') }
        return (
          <div className="space-y-5">
            <Tabs value={tab} onChange={setTab} items={[{ value: 'new', label: L('Подготовить', 'Дайындау', 'To prepare'), count: list.new.length }, { value: 'ready', label: L('Выдать', 'Беру', 'To hand out'), count: list.ready.length }, { value: 'past', label: L('Прошлые', 'Өткендер', 'Past') }]} />
            <div>
              {!list[tab].length && <p className="py-3 text-[15px] text-muted">{L('Здесь пусто', 'Бұл жер бос', 'Nothing here')}</p>}
              {list[tab].length > 0 && <Table stack head={['№', L('Студент', 'Студент', 'Student'), L('Справка', 'Анықтама', 'Certificate'), L('Куда', 'Қайда', 'Where to'), L('Заказана', 'Тапсырыс күні', 'Ordered'), '']}>
                {list[tab].map((c) => (
                  <tr key={c.id}>
                    <td className="tabular text-muted max-sm:hidden!">{c.number}</td>
                    <td className="font-medium max-sm:basis-full">{c.fullName}<span className="ml-2 font-normal text-muted">{c.groupName}</span></td>
                    <td>{names.kind[c.kind]}<p className="text-[14px] text-muted">{LANGS[c.lang]}, {L(`${c.copies} экз.`, `${c.copies} дана`, `${c.copies} copies`)}</p></td>
                    <td className="text-muted">{c.place}{c.note && <p>{c.note}</p>}</td>
                    <td className="text-muted">{day(c.createdAt)}</td>
                    <Actions>
                    {c.status !== 'rejected' && <Button size="sm" variant="ghost" icon={<Printer className="size-4" />} onClick={() => show(c.id)}>{L('Открыть', 'Ашу', 'Open')}</Button>}
                    {c.status === 'new' && <Button size="sm" loading={busy} onClick={() => act('decideCertificate', { id: c.id, status: 'ready' }, L('Студент получит уведомление', 'Студентке хабарлама барады', 'The student is notified'))}>{L('Готова', 'Дайын', 'Ready')}</Button>}
                    {c.status === 'new' && <Button size="sm" variant="ghost" onClick={() => { setRefuse(c.id); setWhy('') }}>{L('Отказать', 'Бас тарту', 'Refuse')}</Button>}
                    {c.status === 'ready' && <Button size="sm" loading={busy} onClick={() => act('decideCertificate', { id: c.id, status: 'issued' }, L('Выдана', 'Берілді', 'Handed out'))}>{L('Выдал', 'Берілді', 'Handed out')}</Button>}
                    {tab === 'past' && <Badge tone={names.status[c.status][1]}>{names.status[c.status][0]}</Badge>}
                    </Actions>
                  </tr>
                ))}
              </Table>}
            </div>
            {paper && <Paper facts={paper} onClose={() => setPaper(undefined)} />}
            <Modal open={!!refuse} onClose={() => setRefuse(null)} size="sm" title={L('Почему отказ', 'Бас тарту себебі', 'Why refuse')}>
              <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (refuse && (await act('decideCertificate', { id: refuse, status: 'rejected', note: why }, L('Отправлено', 'Жіберілді', 'Sent')))) setRefuse(null) }}>
                <Field label={L('Причина', 'Себебі', 'Reason')} htmlFor="ct-why"><Input id="ct-why" required value={why} onChange={(e) => setWhy(e.target.value)} /></Field>
                <Button type="submit" variant="danger" loading={busy}>{L('Отказать', 'Бас тарту', 'Refuse')}</Button>
              </form>
            </Modal>
          </div>
        )
      }}
    </Loaded>
  )
}

/** The text is in the language of the certificate, not of the interface */
function Paper({ facts: f, onClose }: { facts: OpResult<'certificateFacts'>; onClose: () => void }) {
  const L = useL()
  const { lang, kind, number, place } = f.certificate
  const T = (ru: string, kz: string, en: string) => ({ ru, kz, en })[lang]
  const born = formatDate(f.birthDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })
  const title = { study: T('Справка об обучении', 'Оқитыны туралы анықтама', 'Certificate of study'), transcript: T('Выписка об успеваемости', 'Үлгерім туралы көшірме', 'Transcript'), military: T('Справка для военкомата', 'Әскери комиссариатқа анықтама', 'Certificate for the military office') }[kind]
  return (
    <Modal open onClose={onClose} size="lg" title={title} footer={<Button icon={<Printer className="size-4" />} onClick={() => window.print()}>{L('Печать', 'Басып шығару', 'Print')}</Button>}>
      <div className="print-paper space-y-6 text-[15px] leading-relaxed">
        <div className="flex justify-between gap-4"><span>Jambyl Innovation High College</span><span>№ {number}, {formatDate(clockNow(), lang, { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
        <h3 className="text-center text-[20px] font-semibold">{title}</h3>
        <p>
          {T(`Выдана: ${f.fullName}, дата рождения ${born}. Обучается на ${f.course} курсе, группа ${f.groupName}, специальность «${f.specialty}», форма обучения ${f.funding === 'paid' ? 'платная' : 'по гранту'}.`,
            `Берілді: ${f.fullName}, туған күні ${born} ${f.course}-курста, ${f.groupName} тобында, «${f.specialty}» мамандығы бойынша ${f.funding === 'paid' ? 'ақылы негізде' : 'грантта'} оқиды.`,
            `Issued to ${f.fullName}, born ${born}, a student of year ${f.course}, group ${f.groupName}, specialty “${f.specialty}”, ${f.funding === 'paid' ? 'fee-paying' : 'on a grant'}.`)}
        </p>
        {kind === 'transcript' && <p>{T(`Средний балл: ${f.average} из 100.`, `Орташа балл: 100-ден ${f.average}.`, `Average grade: ${f.average} of 100.`)}</p>}
        {place && <p>{T('Для предъявления: ', 'Ұсыну орны: ', 'To be presented to: ')}{place}</p>}
        <p className="pt-10">{T('Директор', 'Директор', 'Director')} ______________________</p>
        <Note>{L('Это пробный текст. Перед работой его заменят формулировкой колледжа.', 'Бұл сынақ мәтін. Жұмыс алдында колледж мәтінімен ауыстырылады.', 'This is a trial text. The college wording will replace it.')}</Note>
      </div>
    </Modal>
  )
}
