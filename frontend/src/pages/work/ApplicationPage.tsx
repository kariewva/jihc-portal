import { useState } from 'react'
import { Check } from 'lucide-react'
import type { ApplicationRow } from '@/core/db'
import { applicationGaps, APPLICATION_STEPS, DOC_KINDS, SPECIALTIES } from '@/core/ops/people'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input, Select } from '@/components/ui/Input'
import { useLabels } from '@/features/work/labels'
import { Attach, FULL_FORM, Loaded, Note, Row, Rows, Section, useAct, useL, useOp } from '@/features/work/ui'
import { cn } from '@/utils'

export default function ApplicationPage() {
  const L = useL()
  const state = useOp('myApplication')
  return (
    <Loaded state={state}>
      {(a) => {
        if (a.status === 'draft' || a.status === 'returned') return <Form key={a.id} saved={a} onChange={state.reload} />
        const text = {
          review: [L('Анкета на проверке', 'Сауалнама тексеруде', 'Your form is under review'), L('Принесите оригиналы документов в приёмную комиссию. Решение придёт сюда и в уведомления.', 'Құжаттардың түпнұсқасын қабылдау комиссиясына әкеліңіз. Шешім осында және хабарламаларда шығады.', 'Bring the original documents to the admissions office. The decision will appear here and in notifications.')],
          accepted: [L('Документы приняты', 'Құжаттар қабылданды', 'Documents accepted'), L('Ждём приказа о зачислении.', 'Қабылдау туралы бұйрықты күтеміз.', 'We are waiting for the enrolment order.')],
          rejected: [L('Анкета отклонена', 'Сауалнама қабылданбады', 'The form was declined'), a.comment ?? ''],
          enrolled: [L('Вы зачислены', 'Сіз қабылдандыңыз', 'You are enrolled'), L('Выйдите и войдите снова: откроется портал студента.', 'Шығып, қайта кіріңіз: студент порталы ашылады.', 'Sign out and in again to open the student portal.')],
        }[a.status]
        return <Section title={text[0]}><p className="py-3 text-[15px]">{text[1]}</p></Section>
      }}
    </Loaded>
  )
}

function Form({ saved, onChange }: { saved: ApplicationRow; onChange: () => void }) {
  const L = useL()
  const labels = useLabels()
  const { act, busy } = useAct()
  const [a, setA] = useState(saved)
  const [step, setStep] = useState(saved.step)
  const gaps = applicationGaps(a)
  const steps = [L('О себе', 'Өзім туралы', 'About you'), L('Учёба', 'Оқу', 'Studies'), L('Родитель', 'Ата-ана', 'Parent'), L('Документы', 'Құжаттар', 'Documents'), L('Проверка', 'Тексеру', 'Check')]
  const go = async (to: number) => { const r = await act('saveApplication', { ...a, step: to }); if (r) { setA(r); setStep(to) } }
  const input = (key: keyof ApplicationRow, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field label={label} htmlFor={`af-${key}`}><Input id={`af-${key}`} value={String(a[key] ?? '')} onChange={(e) => setA({ ...a, [key]: e.target.value })} {...props} /></Field>
  )
  return (
    <div className="max-w-3xl space-y-8">
      {saved.status === 'returned' && <Note tone="warning">{L('Комиссия вернула анкету: ', 'Комиссия сауалнаманы қайтарды: ', 'The office returned your form: ')}{saved.comment}</Note>}
      <ol className="flex gap-1.5">
        {steps.map((s, i) => {
          const n = i + 1
          const done = !gaps.some((g) => g.step === n) && n !== step
          return (
            <li key={s} className="min-w-0 flex-1">
              <button onClick={() => go(n)} aria-current={n === step ? 'step' : undefined} className={cn('w-full border-t-2 pt-2 text-left text-[14px]', n === step ? 'border-ink font-semibold text-ink' : done ? 'border-primary text-muted' : 'border-line text-muted')}>
                <span className="sm:hidden">{done ? <Check className="size-4" /> : n}</span><span className="hidden sm:inline">{s}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <Section title={steps[step - 1]} hint={L('Черновик сохраняется при переходе между шагами', 'Қадамдар арасында өткенде жоба сақталады', 'The draft is saved when you move between steps')}>
        {step === 1 && <div className={cn(FULL_FORM, 'pt-3')}>
          {input('fullName', L('Фамилия и имя', 'Тегі мен аты', 'Last and first name'), { autoComplete: 'name' })}
          {input('birthDate', L('Дата рождения', 'Туған күні', 'Birth date'), { type: 'date' })}
          {input('iin', L('ИИН, 12 цифр', 'ЖСН, 12 сан', 'IIN, 12 digits'), { inputMode: 'numeric', maxLength: 12, autoComplete: 'off' })}
          <Field label={L('Пол', 'Жынысы', 'Gender')} htmlFor="af-gender"><Select id="af-gender" value={a.gender} onChange={(e) => setA({ ...a, gender: e.target.value as 'male' })}><option value="female">{labels.gender.female}</option><option value="male">{labels.gender.male}</option></Select></Field>
          {input('phone', L('Телефон', 'Телефон', 'Phone'), { type: 'tel', autoComplete: 'tel' })}
          {input('address', L('Адрес', 'Мекенжай', 'Address'), { autoComplete: 'street-address' })}
        </div>}
        {step === 2 && <div className={cn(FULL_FORM, 'pt-3')}>
          {input('school', L('Школа', 'Мектеп', 'School'))}
          <Field label={L('Специальность', 'Мамандық', 'Specialty')} htmlFor="af-spec">
            <Select id="af-spec" value={a.specialty} onChange={(e) => setA({ ...a, specialty: e.target.value })}>
              <option value="">{L('Выберите', 'Таңдаңыз', 'Choose')}</option>
              {Object.keys(SPECIALTIES).map((s) => <option key={s} value={s}>{s === 'Учёт и аудит' ? L(s, 'Есеп және аудит', 'Accounting and audit') : L(s, 'Ақпараттық технологиялар', 'Information technology')}</option>)}
            </Select>
          </Field>
          <Field label={L('Форма обучения', 'Оқу түрі', 'Funding')} htmlFor="af-fund"><Select id="af-fund" value={a.funding} onChange={(e) => setA({ ...a, funding: e.target.value as 'paid' })}><option value="paid">{labels.funding.paid}</option><option value="grant">{labels.funding.grant}</option></Select></Field>
        </div>}
        {step === 3 && <div className={cn(FULL_FORM, 'pt-3')}>
          {input('parentName', L('Фамилия и имя родителя', 'Ата-ананың тегі мен аты', 'Parent’s last and first name'))}
          {input('parentPhone', L('Телефон родителя', 'Ата-ананың телефоны', 'Parent’s phone'), { type: 'tel' })}
          {input('parentWork', L('Место работы', 'Жұмыс орны', 'Place of work'))}
        </div>}
        {step === 4 && <Rows>{DOC_KINDS.map((k) => (
          <Row key={k} title={labels.doc[k]} meta={a.documents[k] ? L('Приложено', 'Тіркелді', 'Attached') : L('Фото или PDF до 3 МБ', 'Фото немесе 3 МБ дейінгі PDF', 'A photo or a PDF up to 3 MB')}>
            <Attach label={a.documents[k] ? L('Заменить', 'Ауыстыру', 'Replace') : L('Приложить', 'Тіркеу', 'Attach')} onDone={async (fileId) => { const r = await act('attachDocument', { kind: k, fileId }); if (r) setA({ ...a, documents: r.documents }) }} />
          </Row>
        ))}</Rows>}
        {step === 5 && <div className="space-y-4 pt-3">
          {gaps.some((g) => g.step < 5) ? <Note tone="warning">{L('Не всё заполнено: ', 'Бәрі толтырылмаған: ', 'Something is missing: ')}{[...new Set(gaps.filter((g) => g.step < 5).map((g) => steps[g.step - 1]))].join(', ')}</Note> : <p className="text-[14px]">{a.fullName}, {a.school}. {L('Все поля и документы на месте.', 'Барлық өріс пен құжат орнында.', 'Every field and document is in place.')}</p>}
          <Checkbox checked={a.consent} onChange={(consent) => setA({ ...a, consent })} label={L('Согласен на обработку персональных данных для поступления', 'Түсу үшін дербес деректерді өңдеуге келісемін', 'I agree to the processing of my personal data for admission')} />
        </div>}
        <div className="mt-6 flex justify-between gap-2">
          <Button variant="ghost" disabled={step === 1 || busy} onClick={() => go(step - 1)}>{L('Назад', 'Артқа', 'Back')}</Button>
          {step < APPLICATION_STEPS ? <Button loading={busy} onClick={() => go(step + 1)}>{L('Дальше', 'Әрі қарай', 'Next')}</Button>
            : <Button loading={busy} disabled={gaps.length > 0} onClick={async () => { if ((await act('saveApplication', a)) && (await act('submitApplication', undefined, L('Анкета отправлена', 'Сауалнама жіберілді', 'Form sent')))) onChange() }}>{L('Отправить', 'Жіберу', 'Send')}</Button>}
        </div>
      </Section>
    </div>
  )
}
