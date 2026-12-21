import { useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { Calculator } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Input, Select } from '@/components/ui/Input'
import { useI18n } from '@/locales'
import type { SubjectGrades } from '@/types'
import { belowThreshold, gradePlan, journalThreshold, recentChange } from '@/utils/gradePlan'

const copy = {
  ru: {
    title: 'Калькулятор оценок', goal: 'Цель из 100', left: 'Осталось работ',
    required: 'Минимум за каждую при одинаковых баллах', sum: 'Всего нужно', max: 'Максимальный средний балл',
    impossible: 'Этого числа работ недостаточно для цели.', valid: 'Введите целую цель от 1 до 100 и число работ от 1 до 30.',
    note: 'Прогноз при равном весе работ. Цель считается до округления среднего.',
    change: 'Изменение среднего за последние работы по сравнению с предыдущими', per: 'в каждом периоде',
    clear: 'Нет предметов ниже 70 среди оценённых', empty: 'Пока нет оценок',
  },
  kz: {
    title: 'Баға калькуляторы', goal: 'Мақсат (100-ден)', left: 'Қалған жұмыс саны',
    required: 'Балл бірдей болса, әр жұмысқа кемінде', sum: 'Барлығы қажет', max: 'Ең жоғары орташа балл',
    impossible: 'Мақсатқа жету үшін жұмыс саны жеткіліксіз.', valid: 'Мақсатты 1–100, жұмыс санын 1–30 аралығындағы бүтін санмен енгізіңіз.',
    note: 'Барлық жұмыстың салмағы бірдей деп есептеледі. Мақсат орташа балды дөңгелектеуге дейін тексеріледі.',
    change: 'Соңғы жұмыстардың орташа балының алдыңғылармен салыстырғандағы өзгерісі', per: 'әр кезеңде',
    clear: 'Бағаланған пәндер арасында 70-тен төмен пән жоқ', empty: 'Әзірге баға жоқ',
  },
  en: {
    title: 'Grade calculator', goal: 'Target out of 100', left: 'Remaining assignments',
    required: 'Minimum per assignment for equal scores', sum: 'Total needed', max: 'Highest possible average',
    impossible: 'You need more assignments to reach this target.', valid: 'Enter a whole target from 1 to 100 and 1 to 30 assignments.',
    note: 'All assignments have equal weight in this estimate. The target is checked before rounding.',
    change: 'Change in average for recent assignments compared with the previous set', per: 'per period',
    clear: 'No graded subjects below 70', empty: 'No grades yet',
  },
}

export function GradePlanner({ list }: { list: SubjectGrades[] }) {
  const { locale, t } = useI18n()
  const l = copy[locale]
  const low = belowThreshold(list)
  const [params] = useSearchParams()
  const [id, setId] = useState(params.get('subject') ?? '')
  const [goal, setGoal] = useState(String(journalThreshold))
  const [left, setLeft] = useState('3')
  const selected = list.find(s => s.subjectId === id) ?? low[0] ?? list[0]
  if (!selected) return null
  const scores = [...selected.entries].sort((a,b) => a.date.localeCompare(b.date)).map(e => e.value)
  const change = recentChange(scores)
  const plan = gradePlan(scores, Number(goal), Number(left))
  return <Card className="space-y-4 p-5 text-sm">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><Calculator className="size-5 text-primary" />{l.title}</h2>
    {low.length ? <div className="flex flex-wrap items-center gap-2 text-error">
      <strong>{t.journal.below70}</strong>
      {low.map(s => <button key={s.subjectId} onClick={() => setId(s.subjectId)}
        className="rounded-xl bg-error-soft px-3 py-2 hover:underline">{s.subject} · {s.average}</button>)}
    </div> : <p className="text-muted">{list.some(s => s.entries.length) ? l.clear : l.empty}</p>}
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-3">
        <label className="grid gap-1.5">{t.ui.subject}
          <Select value={selected.subjectId} onChange={e => setId(e.target.value)}>
            {list.map(s => <option key={s.subjectId} value={s.subjectId}>{s.subject}</option>)}
          </Select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1.5">{l.goal}
            <Input type="number" min={1} max={100} value={goal} onChange={e => setGoal(e.target.value)} />
          </label>
          <label className="grid gap-1.5">{l.left}
            <Input type="number" min={1} max={30} value={left} onChange={e => setLeft(e.target.value)} />
          </label>
        </div>
        <p>{t.common.average} · <strong>{scores.length ? selected.average : '—'}</strong></p>
        {change && <p className="text-muted">{l.change} ({change.size} {l.per}) <strong className="text-ink">{change.delta > 0 ? '+' : ''}{change.delta}</strong></p>}
      </div>
      <div role="status" className="flex flex-col justify-center gap-2 rounded-2xl bg-ice p-5 text-deep">
        {!plan ? l.valid : <>
          <span>{plan.possible ? l.required : l.max}</span>
          <strong className="tabular text-3xl">{plan.possible ? plan.minimum : plan.maximum} / 100</strong>
          <p>{plan.possible ? l.sum + ' · ' + plan.needed + ' / ' + Number(left) * 100 : l.impossible}</p>
          <p className="text-xs leading-relaxed">{l.note}</p>
        </>}
      </div>
    </div>
  </Card>
}
