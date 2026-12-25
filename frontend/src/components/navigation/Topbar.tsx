import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Megaphone, TrendingDown, Bell, BookOpenCheck, CalendarClock, CalendarX2, MailOpen, Menu } from 'lucide-react'
import { Dropdown } from '@/components/ui/Dropdown'
import { IconButton } from '@/components/ui/Button'
import { Avatar } from '@/components/shared/Avatar'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { USE_MOCKS } from '@/services/config'
import { call } from '@/services/core.service'
import { contentService, markDemoRead } from '@/services/content.service'
import { useI18n } from '@/locales'
import { UserMenu } from './UserMenu'
import { cn, relativeTime } from '@/utils'
import type { AppNotification } from '@/types'

const kindIcon: Record<AppNotification['kind'], typeof Bell> = {
  announcement: Megaphone,
  risk: TrendingDown,
  grade: BookOpenCheck,
  attendance: CalendarX2,
  schedule: CalendarClock,
  system: Bell,
  invitation: MailOpen,
}

function Notifications() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const { data = [], setData, reload, loading, error } = useAsync(() => contentService.getNotifications(), [])
  const [only, setOnly] = useState(false)
  const visible = only ? data.filter(n => !n.read) : data
  const openItem = (n: AppNotification, close: () => void) => {
    if (!n.link) return
    if (!n.read) {
      if (USE_MOCKS) markDemoRead([n.id])
      void call('readNotices', { ids: [n.id] })
      setData(list => (list ?? []).map(item => item.id === n.id ? { ...item, read: true } : item))
    }
    close()
    navigate(n.link, { state: { notice: n.id } })
  }
  const unread = data.filter((n) => !n.read).length

  return (
    <Dropdown
      className="w-[360px] max-h-[70dvh] overflow-y-auto p-0 max-sm:fixed max-sm:inset-x-3 max-sm:top-[var(--header-h)] max-sm:w-auto"
      trigger={({ toggle, open }) => (
        <IconButton
          aria-expanded={open}
          label={t.common.notifications + ' (' + unread + ')'}
          onClick={() => {
            // fresh on every open: an invitation may have come or been answered since
            reload()
            toggle()
          }}
        >
          <Bell className="size-[19px]" />
          {unread > 0 && <span className="absolute top-0 right-0 grid h-4 min-w-4 place-items-center rounded-full bg-error px-1 text-[10px] font-semibold text-white">{unread}</span>}
        </IconButton>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
            <p className="text-[14px] font-semibold">{t.common.notifications}</p>
            {unread > 0 && (
              <button
                onClick={async () => {
                  await contentService.markNotificationsRead()
                  setData((l) => (l ?? []).map((n) => ({ ...n, read: true })))
                }}
                className="text-[12.5px] font-medium text-primary hover:text-deep"
              >
                {t.common.markAllRead}
              </button>
            )}
          </div>
          <button aria-pressed={only} onClick={() => setOnly(v => !v)}
            className="mx-2.5 mt-2 h-8 rounded-[8px] px-2 text-[13px] text-muted hover:bg-line-soft aria-pressed:bg-ice aria-pressed:font-semibold aria-pressed:text-deep">
            {{ru:'\u041d\u0435\u043f\u0440\u043e\u0447\u0438\u0442\u0430\u043d\u043d\u044b\u0435',kz:'\u041e\u049b\u044b\u043b\u043c\u0430\u0493\u0430\u043d',en:'Unread'}[locale]} ({unread})
          </button>
          <div className="max-h-80 overflow-y-auto p-1.5">
            {loading && !data.length && <SkeletonRows />}
            {error && <ErrorState message={t.common.error} onRetry={reload} />}
            {!loading && !error && visible.length === 0 && <p className="p-6 text-center text-[13px] text-muted">{t.common.noNotifications}</p>}
            {visible.map((n) => {
              const Icon = kindIcon[n.kind]
              return (
                <div
                  key={n.id}
                  className={cn('flex gap-3 rounded-[10px] p-2.5 hover:bg-bg', n.link && 'cursor-pointer')}
                  role={n.link ? 'link' : undefined}
                  tabIndex={n.link ? 0 : undefined}
                  onClick={() => openItem(n, close)}
                  onKeyDown={e => { if (e.key === 'Enter') openItem(n, close) }}
                >
                  <span
                    className={cn(
                      'flex size-6 shrink-0 items-center justify-center',
                      n.read ? 'text-muted' : 'text-primary',
                    )}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
                      {n.title}
                      {!n.read && <span className="size-1.5 rounded-full bg-primary" />}
                    </p>
                    <p className="text-[12.5px] text-muted">{n.text}</p>
                    <p className="mt-1 text-[11.5px] text-faint">{n.kind !== 'schedule' && relativeTime(n.createdAt, locale)}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <button onClick={() => (close(), navigate('/app/notifications'))} className="h-11 w-full border-t border-line-soft text-[14px] font-medium text-primary hover:bg-line-soft">
            {{ ru: 'Все уведомления', kz: 'Барлық хабарламалар', en: 'All notifications' }[locale]}
          </button>
        </div>
      )}
    </Dropdown>
  )
}

/** Where you are, the language and what is new. Search lives on the pages that have something to search. */
export function Topbar({ title, onMenu, menuOpen }: { menuOpen: boolean; title: string; onMenu: () => void }) {
  const { t } = useI18n()
  const { user, session } = useAuth()
  if (!user) return null

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="flex min-h-[var(--header-h)] items-center gap-2 px-4 py-1.5 md:px-8">
        <IconButton label={t.shell.menu} aria-controls="mobile-navigation" aria-expanded={menuOpen} onClick={onMenu} className="-ml-2 lg:hidden">
          <Menu className="size-5" />
        </IconButton>
        <h1 className="min-w-0 text-[17px] leading-tight font-semibold tracking-[-0.015em] wrap-anywhere">{title}</h1>
        {session?.isDemo && <span className="ml-1 hidden text-[13px] text-muted sm:inline">{t.common.demoMode}</span>}

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <LanguageSwitcher tone="plain" className="hidden sm:inline-flex" />
          <Notifications />
          <div className="lg:hidden">
            <Dropdown
              trigger={({ toggle, open }) => (
                <button onClick={toggle} aria-expanded={open} className="ml-1 grid size-10 place-items-center rounded-full" aria-label={t.common.profile}>
                  <Avatar name={`${user.firstName} ${user.lastName}`} size={34} />
                </button>
              )}
            >
              {(close) => <UserMenu close={close} />}
            </Dropdown>
          </div>
        </div>
      </div>
    </header>
  )
}
