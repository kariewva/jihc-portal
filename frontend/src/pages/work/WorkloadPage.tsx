import { useState } from 'react'
import { Download, Plus } from 'lucide-react'
import type { OpResult } from '@/core/routes'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Tabs } from '@/components/ui/Tabs'
import { useAuth } from '@/features/auth/AuthProvider'
import { ApprovalBadge } from '@/features/work/ApprovalBadge'
import { FULL_FORM, Loaded, Note, Section, Table, useAct, useL, useOp } from '@/features/work/ui'
import { downloadCsv } from '@/utils/sheet'

type Line = OpResult<'workload'>['lines'][number]
interface Draft { id?: string; subject: string; groupId: string; teacher: string; autumn: string; spring: string; plan: string }

export default function WorkloadPage() {
  const L = useL()
  const { user } = useAuth()
  const state = useOp('workload')
  const { act, busy } = useAct(state.reload)
  const [tab, setTab] = useState<'teachers' | 'lines'>('teachers')
  const [teacher, setTeacher] = useState('')
  const [form, setForm] = useState<Draft | null>(null)
  const edit = (l: Line) => setForm({ id: l.id, subject: l.subject, groupId: l.groupId, teacher: l.teacher, autumn: String(l.autumn), spring: String(l.spring), plan: String(l.plan) })
  return (
    <Loaded state={state}>
      {(w) => {
        const canEdit = user?.role === 'deputy' && w.approval.status !== 'sent'
        const lines = w.lines.filter((l) => !teacher || l.teacher === teacher)
        const head = [L('Предмет', 'Пән', 'Subject'), L('Группа', 'Топ', 'Group'), L('Преподаватель', 'Оқытушы', 'Teacher'), L('1 семестр', '1 семестр', 'Semester 1'), L('2 семестр', '2 семестр', 'Semester 2'), L('План', 'Жоспар', 'Plan')]
        const field = (key: Exclude<keyof Draft, 'id' | 'groupId'>, label: string, number = false) => form && <Field label={label} htmlFor={`wl-${key}`}><Input id={`wl-${key}`} required inputMode={number ? 'numeric' : undefined} list={key === 'teacher' ? 'wl-teachers' : undefined} value={form[key]} onChange={(e) => setForm({ ...form, [key]: number ? e.target.value.replace(/\D/g, '') : e.target.value })} /></Field>
        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-8 gap-y-2"><Tabs value={tab} onChange={setTab} items={[{ value: 'teachers', label: L('Преподаватели', 'Оқытушылар', 'Teachers') }, { value: 'lines', label: L('Предметы', 'Пәндер', 'Subjects') }]} /><ApprovalBadge status={w.approval.status} /></div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" icon={<Download className="size-4" />} onClick={() => downloadCsv('workload.csv', [head, ...w.lines.map((l) => [l.subject, l.groupName, l.teacher, l.autumn, l.spring, l.plan])])}>{L('Скачать для Excel', 'Excel үшін жүктеу', 'Download for Excel')}</Button>
                {canEdit && <Button size="sm" variant="outline" icon={<Plus className="size-4" />} onClick={() => setForm({ subject: '', groupId: w.groups[0].id, teacher: '', autumn: '', spring: '', plan: '' })}>{L('Добавить', 'Қосу', 'Add')}</Button>}
                {canEdit && w.approval.status !== 'approved' && <Button size="sm" loading={busy} onClick={() => act('sendApproval', { kind: 'workload' }, L('Отправлено директору', 'Директорға жіберілді', 'Sent to the director'))}>{L('Отправить директору', 'Директорға жіберу', 'Send to the director')}</Button>}
              </div>
            </div>
            {w.approval.status === 'returned' && <Note tone="warning">{w.approval.byName}: {w.approval.note}</Note>}
            {tab === 'teachers' ? (
              <Section title={L('Часы за год', 'Жылдық сағат', 'Hours a year')}>
                <Table min={640} head={[L('Преподаватель', 'Оқытушы', 'Teacher'), '', L('Норма', 'Норма', 'Norm'), L('1 семестр', '1 семестр', 'Semester 1'), L('2 семестр', '2 семестр', 'Semester 2'), L('Всего', 'Барлығы', 'Total')]}>
                  {w.teachers.map((t) => (
                    <tr key={t.teacher}>
                      <td><button className="font-medium hover:text-primary" onClick={() => { setTeacher(t.teacher); setTab('lines') }}>{t.teacher}</button></td>
                      <td><Badge tone={t.diff > 0 ? 'error' : t.diff < 0 ? 'warning' : 'neutral'}>{t.diff > 0 ? L(`перегрузка ${t.diff} ч`, `${t.diff} сағат артық`, `${t.diff} h over`) : t.diff < 0 ? L(`не хватает ${-t.diff} ч`, `${-t.diff} сағат жетпейді`, `${-t.diff} h short`) : L('по норме', 'норма бойынша', 'on norm')}</Badge></td>
                      <td className="tabular">{t.norm}</td><td className="tabular">{t.autumn}</td><td className="tabular">{t.spring}</td><td className="tabular font-semibold">{t.year}</td>
                    </tr>
                  ))}
                </Table>
              </Section>
            ) : (
              <Section title={L('Предметы и группы', 'Пәндер мен топтар', 'Subjects and groups')} action={<div className="w-52"><Select value={teacher} onChange={(e) => setTeacher(e.target.value)} aria-label={L('Преподаватель', 'Оқытушы', 'Teacher')}><option value="">{L('Все преподаватели', 'Барлық оқытушылар', 'All teachers')}</option>{w.teachers.map((t) => <option key={t.teacher}>{t.teacher}</option>)}</Select></div>}>
                <Table min={760} head={[...head, '']}>
                  {lines.map((l) => (
                    <tr key={l.id}>
                      <td className="font-medium">{l.subject}</td><td>{l.groupName}</td><td>{l.teacher}</td><td className="tabular">{l.autumn}</td><td className="tabular">{l.spring}</td>
                      <td className="tabular">{l.plan}{l.autumn + l.spring !== l.plan && <Badge className="ml-2" tone="warning">{l.autumn + l.spring - l.plan > 0 ? '+' : ''}{l.autumn + l.spring - l.plan}</Badge>}</td>
                      <td className="text-right">{canEdit && <><Button size="sm" variant="ghost" onClick={() => edit(l)}>{L('Изменить', 'Өзгерту', 'Edit')}</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => act('dropWorkload', { id: l.id }, L('Удалено', 'Жойылды', 'Removed'))}>{L('Удалить', 'Жою', 'Remove')}</Button></>}</td>
                    </tr>
                  ))}
                </Table>
              </Section>
            )}
            <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? L('Изменить нагрузку', 'Жүктемені өзгерту', 'Edit the workload') : L('Добавить нагрузку', 'Жүктеме қосу', 'Add workload')}>
              {form && (
                <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('saveWorkload', { ...form, autumn: Number(form.autumn), spring: Number(form.spring), plan: Number(form.plan) }, L('Сохранено', 'Сақталды', 'Saved'))) setForm(null) }}>
                  <div className={FULL_FORM}>
                    {field('subject', head[0])}
                    <Field label={head[1]} htmlFor="wl-group"><Select id="wl-group" value={form.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>{w.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
                    {field('teacher', head[2])}{field('plan', L('План на год, ч', 'Жылдық жоспар, сағ', 'Plan for the year, h'), true)}{field('autumn', L('1 семестр, ч', '1 семестр, сағ', 'Semester 1, h'), true)}{field('spring', L('2 семестр, ч', '2 семестр, сағ', 'Semester 2, h'), true)}
                  </div>
                  <datalist id="wl-teachers">{w.teachers.map((t) => <option key={t.teacher} value={t.teacher} />)}</datalist>
                  <Button type="submit" loading={busy}>{L('Сохранить', 'Сақтау', 'Save')}</Button>
                </form>
              )}
            </Modal>
          </div>
        )
      }}
    </Loaded>
  )
}
