import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { NoticeCategory } from '@/core/db'
import { NOTICE_CATEGORIES } from '@/core/ops/office'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Tabs } from '@/components/ui/Tabs'
import { Loaded, Note, Row, Rows, Section, useAct, useFormat, useL, useOp } from '@/features/work/ui'

export default function NotificationsPage() {
  const L = useL()
  const { moment } = useFormat()
  const go = useNavigate()
  const state = useOp('notices')
  const { act, busy } = useAct(state.reload)
  const [tab, setTab] = useState<NoticeCategory | 'all'>('all')
  const names: Record<NoticeCategory, string> = { schedule: L('Расписание', 'Кесте', 'Timetable'), requests: L('Заявки', 'Өтінімдер', 'Requests'), payments: L('Оплата', 'Төлем', 'Payments'), study: L('Учёба', 'Оқу', 'Study') }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} items={[{ value: 'all' as const, label: L('Все', 'Барлығы', 'All') }, ...NOTICE_CATEGORIES.map((c) => ({ value: c, label: names[c] }))]} />
        <Button size="sm" variant="outline" loading={busy} disabled={!state.data?.some((n) => !n.readAt)} onClick={() => act('readNotices', {})}>{L('Прочитать все', 'Барлығын оқу', 'Mark all read')}</Button>
      </div>
      <Section className="pt-5">
        <Loaded state={state} empty={L('Уведомлений нет', 'Хабарламалар жоқ', 'No notifications')}>
          {(rows) => {
            const list = rows.filter((n) => tab === 'all' || n.category === tab)
            return list.length ? (
              <Rows>
                {list.map((n) => (
                  <Row key={n.id} title={n.title} meta={<>{n.text}<span className="block text-[12.5px]">{moment(n.createdAt)}</span></>}>
                    {!n.readAt && <Badge tone="primary">{L('Новое', 'Жаңа', 'New')}</Badge>}
                    {n.link && <Button size="sm" variant="ghost" onClick={async () => { if (!n.readAt) await act('readNotices', { ids: [n.id] }); go(n.link!) }}>{L('Открыть', 'Ашу', 'Open')}</Button>}
                  </Row>
                ))}
              </Rows>
            ) : <p className="text-[14px] text-muted">{L('В этой теме пусто', 'Бұл тақырыпта ештеңе жоқ', 'Nothing in this topic')}</p>
          }}
        </Loaded>
      </Section>
      <Note>{L('Уведомления приходят в портал. Telegram подключим, когда колледж создаст своего бота.', 'Хабарламалар порталға келеді. Telegram колледж өз ботын жасағанда қосылады.', 'Notifications arrive in the portal. Telegram will be added once the college has its own bot.')}</Note>
    </div>
  )
}
