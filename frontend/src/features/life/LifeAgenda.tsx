import { LifeCover } from './LifeCover'
import { useState } from 'react'
import { CalendarPlus, Check, Download, ExternalLink, MapPin } from 'lucide-react'
import { useI18n } from '@/locales'
import { useAsync } from '@/hooks/useAsync'
import { contentService } from '@/services/content.service'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { formatDate } from '@/utils'
import { agenda, calendarFile, registrations, toggleEvent } from './calendar'

const labels = {
  ru: ['Афиша', 'Мой календарь', 'Записаться', 'Отменить запись', 'Выбери событие на афише, чтобы добавить его в календарь.', 'Демо · Запись видна только в этой вкладке. Организатор её не получит.', 'Скачать .ics', 'Пока нет событий', 'Не удалось сохранить изменения'],
  kz: ['Афиша', 'Менің күнтізбем', 'Тіркелу', 'Тіркеуден бас тарту', 'Күнтізбеге қосу үшін афишадан іс-шараны таңдаңыз.', 'Демо · Тіркелу тек осы қойындыда көрінеді. Ұйымдастырушыға жіберілмейді.', '.ics жүктеу', 'Әзірге іс-шаралар жоқ', 'Өзгерістер сақталмады'],
  en: ['Events', 'My calendar', 'Register', 'Cancel registration', 'Choose an event to add it to your calendar.', 'Demo · Registration stays in this tab. Organizers will not receive it.', 'Download .ics', 'No events yet', 'Could not save changes'],
}

export function LifeAgenda({ student }: { student: string }) {
  const { locale, t } = useI18n()
  const [all, mine, join, cancel, empty, note, download, none, error] = labels[locale]
  const key = 'life:v1:' + student
  const [ids, setIds] = useState(() => registrations(key))
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState<'all' | 'mine'>('all')
  const events = useAsync(() => contentService.getEvents(), [])
  const list = events.data ?? []
  const personal = agenda(list, ids)
  const visible = tab === 'mine' ? personal : agenda(list, list.map(e => e.id))

  function toggle(id: string) {
    const next = toggleEvent(ids, id)
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
      setIds(next)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }

  return <Card className="space-y-4 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs<'all' | 'mine'> value={tab} onChange={setTab} items={[
        { value: 'all', label: all }, { value: 'mine', label: mine, count: personal.length },
      ]} />
      <a className="inline-flex items-center gap-2 text-sm font-semibold text-deep hover:underline"
        href="https://jihclubs.kz" target="_blank" rel="noopener noreferrer">JIHC Clubs <ExternalLink className="size-4" /></a>
    </div>
    <p className="text-xs text-muted">{note}</p>
    {failed && <p role="alert" className="text-error">{error}</p>}
    {events.loading ? <SkeletonRows rows={3} /> : events.error ?
      <ErrorState message={t.common.error} onRetry={events.reload} /> :
      !visible.length ? <p className="py-5 text-center text-sm text-muted">{tab === 'mine' ? empty : none}</p> :
      <ul className="divide-y divide-line-soft">
        {visible.map(e => {
          const joined = ids.includes(e.id)
          return <li key={e.id} className="flex flex-wrap items-center gap-3 py-4">
            <LifeCover topic={e.category} small className="hidden h-16 w-24 rounded-xl sm:grid" />
            <div className="w-20 rounded-xl bg-ice py-3 text-center text-sm font-semibold text-deep">
              {formatDate(e.date, locale, { day: 'numeric', month: 'short' })}
              <div className="mt-1 text-xs font-medium">{e.time}</div>
            </div>
            <div className="min-w-[140px] flex-1">
              <h3 className="font-semibold">{e.title}</h3>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted"><MapPin className="size-4 shrink-0" />{e.place}</p>
            </div>
            <Button variant={joined ? 'outline' : 'primary'} size="sm" className="w-full sm:w-auto"
              aria-label={(joined ? cancel : join) + ' · ' + e.title}
              icon={joined ? <Check className="size-4 text-success" /> : <CalendarPlus className="size-4" />}
              onClick={() => toggle(e.id)}>{joined ? cancel : join}</Button>
          </li>
        })}
      </ul>}
    {tab === 'mine' && personal.length > 0 && <a download="JIHC-Life.ics"
      href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendarFile(personal))}
      className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">
      <Download className="size-4" />{download}
    </a>}
  </Card>
}
