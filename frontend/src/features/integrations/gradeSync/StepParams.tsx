import { SchoolDate } from '@/components/ui/SchoolDate'
import { isSchoolDay } from '@/utils/schoolDays'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight } from 'lucide-react'
import type { WorkType } from '@/types'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select } from '@/components/ui/Input'
import { workTypeLabel } from '@/locales/enums'
import { useI18n } from '@/locales'
import type { GradeSyncState } from './useGradeSync'
import type { Dictionary } from '@/locales/ru'
import { useMemo } from 'react'
import { fmt } from '@/utils'

const workTypes: WorkType[] = ['lab', 'quiz', 'current', 'homework', 'project', 'midterm', 'exam']

const makeSchema = (t: Dictionary) =>
  z.object({
    groupId: z.string().min(1, t.sync.pickGroup),
    subjectId: z.string().min(1, t.sync.pickSubject),
    date: z.string().refine(isSchoolDay, t.sync.pickDate),
    workType: z.enum(['current', 'quiz', 'lab', 'project', 'midterm', 'exam', 'homework']),
    maxScore: z.coerce.number().int(t.sync.integer).min(1, t.sync.min1).max(100, t.sync.max100),
    title: z.string().max(80).optional(),
  })
type FormIn = z.input<ReturnType<typeof makeSchema>>
type FormOut = z.output<ReturnType<typeof makeSchema>>

export function StepParams({ s }: { s: GradeSyncState }) {
  const { t, locale } = useI18n()
  const schema = useMemo(() => makeSchema(t), [t])
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormIn, unknown, FormOut>({ resolver: zodResolver(schema), defaultValues: s.params })

  const groupId = watch('groupId')
  const subjects = s.subjects.filter((x) => !groupId || x.groupIds.includes(groupId))

  const submit = handleSubmit((v) => {
    s.setParams({ ...v, title: v.title ?? '' })
    s.setStep('grades')
  })

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Field label={t.common.group} htmlFor="gs-group" error={errors.groupId?.message}>
        <Select
          id="gs-group"
          aria-invalid={!!errors.groupId}
          {...register('groupId', {
            onChange: (e) => {
              const ok = s.subjects.find((x) => x.id === watch('subjectId'))?.groupIds.includes(e.target.value)
              if (!ok) setValue('subjectId', '')
            },
          })}
        >
          <option value="">{t.sync.pickGroup}</option>
          {s.groups.map((g) => (
            <option key={g.id} value={g.id}>
              {fmt(t.sync.groupOption, { name: g.name, n: g.studentsCount })}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.ui.subject} htmlFor="gs-subject" error={errors.subjectId?.message}>
        <Select id="gs-subject" aria-invalid={!!errors.subjectId} {...register('subjectId')} disabled={!groupId}>
          <option value="">{groupId ? t.sync.pickSubject : t.sync.pickGroupFirst}</option>
          {subjects.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.ui.date} htmlFor="gs-date" error={errors.date?.message}>
        <SchoolDate id="gs-date" value={watch('date')} onChange={v => setValue('date', v, { shouldValidate: true })} />
      </Field>
      <Field label={t.ui.workType} htmlFor="gs-type">
        <Select id="gs-type" {...register('workType')}>
          {workTypes.map((w) => (
            <option key={w} value={w}>
              {workTypeLabel[locale][w]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t.ui.maxScore} htmlFor="gs-max" error={errors.maxScore?.message} hint={t.sync.scaleHint}>
        <Input id="gs-max" type="number" inputMode="numeric" min={1} max={100} aria-invalid={!!errors.maxScore} {...register('maxScore')} />
      </Field>
      <Field label={t.sync.workTitle} htmlFor="gs-title" hint={t.sync.workTitleHint}>
        <Input id="gs-title" placeholder={t.sync.workTitlePh} {...register('title')} />
      </Field>
      <div className="flex justify-end md:col-span-2">
        <Button type="submit" iconRight={<ArrowRight className="size-4" />}>
          {t.sync.toGrades}
        </Button>
      </div>
    </form>
  )
}
