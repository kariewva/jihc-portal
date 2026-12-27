import { useState } from 'react'
import { Plus } from 'lucide-react'
import { isoDay } from '@/core/kit'
import type { OpResult } from '@/core/routes'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { SchoolDate } from '@/components/ui/SchoolDate'
import { FileLink, Loaded, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { useAsync } from '@/hooks/useAsync'
import { teacherService } from '@/services/teacher.service'
import type { Group, Subject } from '@/types'
import { addDays, cn, toISODate } from '@/utils'
import { clockNow } from '@/utils/clock'
import { schoolDay } from '@/utils/schoolDays'

type Given = OpResult<'givenHomework'>[number]

export default function TeacherHomeworkPage() {
  const L = useL()
  const list = useOp('givenHomework')
  const own = useAsync(async () => ({ groups: await teacherService.getMyGroups(), subjects: await teacherService.getMySubjects() }), [])
  const [group, setGroup] = useState('')
  const [creating, setCreating] = useState(false)
  const [active, setActive] = useState<string>()
  const today = isoDay(clockNow())
  const detail = list.data?.find((h) => h.id === active)
  const groups = [...new Map((list.data ?? []).map((h) => [h.groupId, h.groupName]))]

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-56">
          {groups.length > 1 && (
            <Select aria-label={L('Группа', 'Топ', 'Group')} value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">{L('Все группы', 'Барлық топтар', 'All groups')}</option>
              {groups.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </div>
        <Button icon={<Plus className="size-4" />} disabled={!own.data} onClick={() => setCreating(true)}>
          {L('Новое задание', 'Жаңа тапсырма', 'New homework')}
        </Button>
      </div>
      <Loaded state={list} empty={L('Вы ещё не выдавали заданий', 'Сіз әлі тапсырма берген жоқсыз', 'You have not given any homework yet')}>
        {(all) => {
          const shown = all.filter((h) => !group || h.groupId === group)
          const now = shown.filter((h) => h.dueOn >= today).reverse()
          const past = shown.filter((h) => h.dueOn < today)
          return (
            <div className="space-y-10">
              <Section title={L('Сдают сейчас', 'Қазір тапсырып жатыр', 'Open now')}>
                {now.length ? (
                  <Tasks items={now} onOpen={setActive} />
                ) : (
                  <p className="py-4 text-[15px] text-muted">{L('Открытых заданий нет', 'Ашық тапсырма жоқ', 'No open homework')}</p>
                )}
              </Section>
              {past.length > 0 && (
                <Section title={L('Срок прошёл', 'Мерзімі өтті', 'Past the due date')}>
                  <Tasks items={past} onOpen={setActive} />
                </Section>
              )}
            </div>
          )
        }}
      </Loaded>
      <Modal open={creating} onClose={() => setCreating(false)} title={L('Новое задание', 'Жаңа тапсырма', 'New homework')}>
        {creating && own.data && (
          <NewTask
            {...own.data}
            onDone={() => {
              setCreating(false)
              list.reload()
            }}
          />
        )}
      </Modal>
      <Modal open={!!detail} onClose={() => setActive(undefined)} title={detail?.title} description={detail && `${detail.groupName}, ${detail.subject}`} size="lg">
        {detail && <Answers key={detail.id} task={detail} onSaved={list.reload} />}
      </Modal>
    </div>
  )
}

function Tasks({ items, onOpen }: { items: Given[]; onOpen: (id: string) => void }) {
  const L = useL()
  const { day } = useFormat()
  return (
    <ul className="divide-y divide-line-soft">
      {items.map((h) => (
        <li key={h.id}>
          <button type="button" onClick={() => onOpen(h.id)} className="flex w-full flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3.5 text-left hover:text-primary">
            <span className="min-w-0 basis-full sm:flex-1 sm:basis-0">
              <span className="block text-[15px] font-medium wrap-anywhere">{h.title}</span>
              <span className="mt-0.5 block text-[14px] text-muted">
                {h.groupName}, {h.subject}, {L(`до ${day(h.dueOn)}`, `${day(h.dueOn)} дейін`, `due ${day(h.dueOn)}`)}
              </span>
            </span>
            <span className="tabular text-[14px] text-muted">
              {L(`сдали ${h.submitted} из ${h.students}`, `${h.students} ішінен ${h.submitted} тапсырды`, `${h.submitted} of ${h.students} handed in`)}
            </span>
            <span className={cn('text-[14px] sm:w-32 sm:text-right', h.waiting ? 'font-medium text-warning' : 'text-muted')}>
              {h.waiting ? L(`проверить: ${h.waiting}`, `тексеру керек: ${h.waiting}`, `to review: ${h.waiting}`) : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function NewTask({ groups, subjects, onDone }: { groups: Group[]; subjects: Subject[]; onDone: () => void }) {
  const L = useL()
  const { act, busy } = useAct()
  const [groupId, setGroupId] = useState(groups[0]?.id ?? '')
  const taught = subjects.filter((s) => s.groupIds.includes(groupId))
  const [picked, setPicked] = useState('')
  const subjectId = taught.some((s) => s.id === picked) ? picked : (taught[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueOn, setDueOn] = useState(() => toISODate(schoolDay(addDays(clockNow(), 7))))
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (await act('giveHomework', { groupId, subjectId, title, instructions, dueOn }, L('Задание выдано группе', 'Тапсырма топқа берілді', 'Homework given to the group')))
          onDone()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={L('Группа', 'Топ', 'Group')} htmlFor="hw-group">
          <Select id="hw-group" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={L('Предмет', 'Пән', 'Subject')} htmlFor="hw-subject">
          <Select id="hw-subject" value={subjectId} onChange={(e) => setPicked(e.target.value)}>
            {taught.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={L('Название', 'Атауы', 'Title')} htmlFor="hw-title">
        <Input id="hw-title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={L('Что сделать', 'Не істеу керек', 'What to do')} htmlFor="hw-text">
        <Textarea id="hw-text" required rows={5} maxLength={4000} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
      </Field>
      <Field label={L('Сдать до', 'Тапсыру мерзімі', 'Due date')} htmlFor="hw-due">
        <SchoolDate id="hw-due" value={dueOn} onChange={setDueOn} />
      </Field>
      <Button type="submit" loading={busy} disabled={!subjectId || !title.trim() || !instructions.trim()}>
        {L('Выдать задание', 'Тапсырма беру', 'Give homework')}
      </Button>
    </form>
  )
}

function Answers({ task, onSaved }: { task: Given; onSaved: () => void }) {
  const L = useL()
  const answers = useOp('homeworkAnswers', { id: task.id })
  return (
    <div className="space-y-6">
      <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{task.instructions}</p>
      <Section title={L(`Сдали ${task.submitted} из ${task.students}`, `${task.students} ішінен ${task.submitted} тапсырды`, `${task.submitted} of ${task.students} handed in`)}>
        <Loaded state={answers} empty={L('Пока никто не сдал', 'Әзірге ешкім тапсырған жоқ', 'Nobody has handed it in yet')}>
          {(rows) => (
            <ul className="divide-y divide-line-soft">
              {rows.map((a) => (
                <Answer
                  key={a.id}
                  task={task}
                  answer={a}
                  onSaved={() => {
                    answers.reload()
                    onSaved()
                  }}
                />
              ))}
            </ul>
          )}
        </Loaded>
      </Section>
    </div>
  )
}

function Answer({ task, answer: a, onSaved }: { task: Given; answer: OpResult<'homeworkAnswers'>[number]; onSaved: () => void }) {
  const L = useL()
  const { moment } = useFormat()
  const { act, busy } = useAct(onSaved)
  const [feedback, setFeedback] = useState(a.feedback ?? '')
  const late = !!a.submittedAt && isoDay(new Date(a.submittedAt)) > task.dueOn
  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="text-[15px] font-medium">{a.fullName}</p>
        <p className={cn('text-[14px]', late ? 'text-warning' : 'text-muted')}>
          {late && L('после срока, ', 'мерзімнен кейін, ', 'late, ')}
          {moment(a.submittedAt)}
        </p>
      </div>
      {a.text && <p className="text-[15px] whitespace-pre-wrap wrap-anywhere">{a.text}</p>}
      {a.fileId && <FileLink id={a.fileId} label={a.fileName ?? L('Файл', 'Файл', 'File')} />}
      <Textarea
        rows={2}
        maxLength={2000}
        aria-label={L(`Комментарий для ${a.fullName}`, `${a.fullName} үшін пікір`, `Comment for ${a.fullName}`)}
        placeholder={L('Комментарий студенту', 'Студентке пікір', 'Comment for the student')}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
      />
      <Button
        size="sm"
        variant="outline"
        loading={busy}
        disabled={!feedback.trim() || feedback.trim() === a.feedback}
        onClick={() => act('reviewHomework', { id: task.id, answerId: a.id, feedback }, L('Комментарий отправлен', 'Пікір жіберілді', 'Comment sent'))}
      >
        {a.feedback ? L('Изменить комментарий', 'Пікірді өзгерту', 'Update comment') : L('Проверено', 'Тексерілді', 'Mark as reviewed')}
      </Button>
    </li>
  )
}
