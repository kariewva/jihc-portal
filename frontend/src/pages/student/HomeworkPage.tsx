import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isoDay } from '@/core/kit'
import type { MyHomework } from '@/core/ops/homework'
import { Button } from '@/components/ui/Button'
import { Select, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { homeworkStatus } from '@/features/study/model'
import { Attach, FileLink, Loaded, Note, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'
import { clockNow } from '@/utils/clock'

export default function HomeworkPage() {
  const L = useL()
  const list = useOp('myHomework')
  const [params, setParams] = useSearchParams()
  const [subject, setSubject] = useState('')
  const today = isoDay(clockNow())
  const open = list.data?.find((h) => h.id === params.get('id'))
  const show = (id?: string) => setParams(id ? { id } : {}, { replace: true })

  return (
    <Loaded
      state={list}
      empty={L(
        'Заданий пока нет. Когда преподаватель выдаст задание, оно появится здесь.',
        'Әзірге тапсырма жоқ. Оқытушы тапсырма бергенде, ол осында шығады.',
        'No homework yet. It will appear here when a teacher gives it.',
      )}
    >
      {(all) => {
        const shown = all.filter((h) => !subject || h.subjectId === subject)
        const of = (s: ReturnType<typeof homeworkStatus>) => shown.filter((h) => homeworkStatus(h, today) === s)
        const subjects = [...new Map(all.map((h) => [h.subjectId, h.subject]))]
        const todo = of('pending')
        const late = of('overdue')
        const done = of('submitted').reverse()
        return (
          <div className="space-y-10">
            {subjects.length > 1 && (
              <div className="w-full sm:w-72">
                <Select aria-label={L('Предмет', 'Пән', 'Subject')} value={subject} onChange={(e) => setSubject(e.target.value)}>
                  <option value="">{L('Все предметы', 'Барлық пәндер', 'All subjects')}</option>
                  {subjects.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            {late.length > 0 && (
              <Section title={L('Срок прошёл', 'Мерзімі өтті', 'Overdue')}>
                <Tasks items={late} late onOpen={show} />
              </Section>
            )}
            <Section title={L('Нужно сдать', 'Тапсыру керек', 'To hand in')}>
              {todo.length ? <Tasks items={todo} onOpen={show} /> : <p className="py-4 text-[15px] text-muted">{L('Всё сдано', 'Бәрі тапсырылды', 'Everything is handed in')}</p>}
            </Section>
            {done.length > 0 && (
              <Section title={L('Сдано', 'Тапсырылды', 'Handed in')}>
                <Tasks items={done} onOpen={show} />
              </Section>
            )}
            <Modal open={!!open} onClose={() => show()} title={open?.title} description={open && `${open.subject}, ${open.teacher}`} size="lg">
              {open && <Work key={`${open.id}:${open.answer?.submittedAt ?? ''}`} task={open} today={today} onSaved={list.reload} />}
            </Modal>
          </div>
        )
      }}
    </Loaded>
  )
}

function Tasks({ items, late, onOpen }: { items: MyHomework[]; late?: boolean; onOpen: (id: string) => void }) {
  const L = useL()
  const { day } = useFormat()
  return (
    <ul className="divide-y divide-line-soft">
      {items.map((h) => (
        <li key={h.id}>
          <button type="button" onClick={() => onOpen(h.id)} className="flex w-full flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3.5 text-left hover:text-primary">
            <span className="min-w-0 basis-full sm:flex-1 sm:basis-0">
              <span className="block text-[15px] font-medium wrap-anywhere">{h.title}</span>
              <span className="mt-0.5 block text-[14px] text-muted">{h.subject}</span>
            </span>
            <span className={cn('text-[14px]', late ? 'text-error' : h.answer?.feedback ? 'text-success' : 'text-muted')}>
              {h.answer?.feedback
                ? L('Проверено', 'Тексерілді', 'Reviewed')
                : h.answer?.submittedAt
                  ? L('Ждёт проверки', 'Тексеруді күтуде', 'Waiting for review')
                  : L(`до ${day(h.dueOn)}`, `${day(h.dueOn)} дейін`, `due ${day(h.dueOn)}`)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Work({ task, today, onSaved }: { task: MyHomework; today: string; onSaved: () => void }) {
  const L = useL()
  const { day, moment } = useFormat()
  const { act, busy } = useAct(onSaved)
  const a = task.answer
  const [text, setText] = useState(a?.text ?? '')
  const [file, setFile] = useState(a?.fileId ? { id: a.fileId, name: a.fileName ?? '' } : undefined)
  const save = (submit: boolean, done: string) => act('answerHomework', { id: task.id, text, fileId: file?.id, submit }, done)

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{task.instructions}</p>
      <p className={cn('text-[14px]', !a?.submittedAt && task.dueOn < today ? 'text-error' : 'text-muted')}>
        {L(
          `Выдано ${day(task.assignedOn)}, сдать до ${day(task.dueOn)}`,
          `${day(task.assignedOn)} берілді, ${day(task.dueOn)} дейін тапсыру керек`,
          `Given on ${day(task.assignedOn)}, due ${day(task.dueOn)}`,
        )}
      </p>
      {a?.submittedAt ? (
        <div className="space-y-4 border-t border-line pt-4">
          <p className="text-[14px] text-muted">
            {L('Ваш ответ', 'Жауабыңыз', 'Your answer')}, {moment(a.submittedAt)}
          </p>
          {a.text && <p className="text-[15px] whitespace-pre-wrap wrap-anywhere">{a.text}</p>}
          {a.fileId && <FileLink id={a.fileId} label={a.fileName ?? L('Файл', 'Файл', 'File')} />}
          {a.feedback ? (
            <div className="border-t border-line pt-4">
              <p className="text-[14px] text-muted">{L('Комментарий преподавателя', 'Оқытушының пікірі', 'Teacher’s comment')}</p>
              <p className="mt-1 text-[15px] whitespace-pre-wrap">{a.feedback}</p>
            </div>
          ) : (
            <Button
              variant="outline"
              loading={busy}
              onClick={() => save(false, L('Можно исправить и сдать снова', 'Түзетіп, қайта тапсыруға болады', 'You can edit it and hand it in again'))}
            >
              {L('Забрать и исправить', 'Қайтарып алып түзету', 'Take back and edit')}
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4 border-t border-line pt-4">
          <label className="block text-[14px] font-medium" htmlFor="hw-answer">
            {L('Ваш ответ', 'Жауабыңыз', 'Your answer')}
          </label>
          <Textarea id="hw-answer" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center gap-3">
            <Attach label={L('Приложить фото или PDF', 'Фото немесе PDF тіркеу', 'Attach a photo or PDF')} name={file?.name} onDone={(id, name) => setFile({ id, name })} />
            {file && (
              <Button size="sm" variant="ghost" onClick={() => setFile(undefined)}>
                {L('Убрать файл', 'Файлды алып тастау', 'Remove file')}
              </Button>
            )}
          </div>
          {task.dueOn < today && (
            <Note>{L('Срок прошёл, но работу ещё можно сдать.', 'Мерзімі өтті, бірақ жұмысты әлі тапсыруға болады.', 'The date has passed, but you can still hand it in.')}</Note>
          )}
          <div className="flex flex-wrap gap-2">
            <Button loading={busy} disabled={!text.trim() && !file} onClick={() => save(true, L('Работа сдана', 'Жұмыс тапсырылды', 'Handed in'))}>
              {L('Сдать работу', 'Жұмысты тапсыру', 'Hand in')}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => save(false, L('Черновик сохранён', 'Нобай сақталды', 'Draft saved'))}>
              {L('Сохранить черновик', 'Нобайды сақтау', 'Save draft')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
