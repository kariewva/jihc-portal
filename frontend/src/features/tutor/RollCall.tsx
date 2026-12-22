import { useState } from 'react'
import { Users } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { useAsync } from '@/hooks/useAsync'
import { useI18n } from '@/locales'
import { tutorService } from '@/services/tutor.service'
import type { Group, User } from '@/types'

const copy = {
  ru: ['Вечерняя перекличка','Юноши','Девушки','Куратор','Дата','Не отмечен','На месте','Отсутствует','Причина отсутствия','Сохранить','Сохранено в этой вкладке','Не удалось сохранить','Отмечено','Все на месте','Нет закреплённых студентов'],
  kz: ['Кешкі түгендеу','Ұлдар','Қыздар','Куратор','Күні','Белгіленбеген','Орнында','Жоқ','Болмау себебі','Сақтау','Осы қойындыда сақталды','Сақтау мүмкін болмады','Белгіленді','Барлығы орнында','Бекітілген студенттер жоқ'],
  en: ['Evening roll call','Boys','Girls','Curator','Date','Unmarked','Present','Absent','Reason for absence','Save','Saved in this tab','Could not save','Marked','All present','No assigned residents'],
}

export function RollCall({ groups, today, user }: { groups: Group[]; today: string; user: User }) {
  const { locale } = useI18n()
  const [id, choose] = useState(groups[0]?.id)
  const [day, date] = useState(today)
  const group = groups.find(g => g.id === id) ?? groups[0]
  const [title, boys, girls, curator, label] = copy[locale]
  if (!group) return null
  const storage = ['tutor-roll', user.id, group.id, day].join(':')
  return <Card className="pb-4">
    <CardHeader title={title} icon={<Users />} subtitle={(user.gender === 'male' ? boys : girls) + ' · ' + user.lastName + ' ' + user.firstName} />
    <div className="space-y-3 px-5">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={group.id} onChange={choose} items={groups.map(g => ({ value: g.id, label: g.name }))} />
        <span className="text-sm text-muted">{curator} · {group.curator}</span>
        <input className="ml-auto rounded-xl border border-line bg-surface px-3 py-2 text-sm" type="date" aria-label={label}
          max={today} value={day} onChange={e => { if (e.target.value && e.target.value <= today) date(e.target.value) }} />
      </div>
      <Sheet key={storage} storage={storage} group={group.id} />
    </div>
  </Card>
}

type Marks = Record<string, { status: string; reason: string }>
function Sheet({storage, group}: {storage: string; group: string}) {
  const { locale, t } = useI18n()
  const roster = useAsync(() => tutorService.roster(group), [group])
  const [marks, set] = useState<Marks>(() => {
    try { return JSON.parse(sessionStorage.getItem(storage) ?? '{}') ?? {} } catch { return {} }
  })
  const [message, notify] = useState('')
  const [, , , , , unset, here, away, reason, save, saved, failed, count, all, empty] = copy[locale]
  const list = roster.data ?? []
  function update(next: Marks) {
    set(next)
    notify('')
  }
  if (roster.error) return <p role="alert">{t.common.error}</p>
  if (roster.loading) return <p>…</p>
  if (!list.length) return <p>{empty}</p>
  return <form className="space-y-3" onSubmit={e => {
    e.preventDefault()
    try { sessionStorage.setItem(storage, JSON.stringify(marks)); notify(saved) } catch { notify(failed) }
  }}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span>{count} · {list.filter(s => marks[s.id]?.status).length}/{list.length}</span>
      <Button type="button" variant="outline" size="sm" onClick={() => update(Object.fromEntries(list.map(({id}) =>
        [id, marks[id]?.status ? marks[id] : {status: 'present', reason: ''}] )))}>{all}</Button>
    </div>
    <ul className="max-h-72 divide-y divide-line-soft overflow-y-auto pr-2">
      {list.map(({id, fullName}) => {
        const mark = marks[id] ?? {status: '', reason: ''}
        return <li key={id} className="grid items-center gap-2 py-2 text-sm sm:grid-cols-[1fr_12rem]">
          <span>{fullName}</span>
          <Select aria-label={fullName} value={mark.status} onChange={e => update({...marks, [id]: {status: e.target.value, reason: ''}})}>
            <option value="">{unset}</option><option value="present">{here}</option><option value="absent">{away}</option>
          </Select>
          {mark.status === 'absent' && <Input required pattern=".*\S.*" maxLength={160} className="sm:col-span-2"
            aria-label={reason + ' · ' + fullName} placeholder={reason} value={mark.reason}
            onChange={e => update({...marks, [id]: {...mark, reason: e.target.value}})} />}
        </li>
      })}
    </ul>
    <div className="flex items-center justify-end gap-3 text-sm"><span role="status">{message}</span>
      <Button type="submit" size="sm">{save}</Button>
    </div>
  </form>
}
