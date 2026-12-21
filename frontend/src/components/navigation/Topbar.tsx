import { ErrorState, SkeletonRows } from '@/components/ui/Feedback'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BookOpenCheck, CalendarClock, CalendarX2, LogOut, MailOpen, Menu, Search, Settings, UserRound } from 'lucide-react'
import { Dropdown, MenuItem } from '@/components/ui/Dropdown'
import { IconButton } from '@/components/ui/Button'
import { DemoBadge } from '@/components/ui/Badge'
import { Avatar } from '@/components/shared/Avatar'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAsync } from '@/hooks/useAsync'
import { contentService } from '@/services/content.service'
import { useI18n } from '@/locales'
import { cn, relativeTime } from '@/utils'
import type { AppNotification } from '@/types'

const kindIcon: Record<AppNotification['kind'], typeof Bell> = {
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
  const unread = data.filter((n) => !n.read).length

  return (
    <Dropdown
      className="w-[360px] max-h-[70dvh] overflow-y-auto p-0 max-sm:fixed max-sm:inset-x-3 max-sm:top-[var(--header-h)] max-sm:w-auto"
      trigger={({ toggle, open }) => (
        <IconButton
          aria-expanded={open}
          label={t.common.notifications}
          onClick={() => {
            // fresh on every open: an invitation may have come or been answered since
            reload()
            toggle()
          }}
        >
          <Bell className="size-[19px]" />
          {unread > 0 && <span className="absolute top-2 right-2 flex size-2 rounded-full bg-error ring-2 ring-white" />}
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
          <div className="max-h-80 overflow-y-auto p-1.5">
            {loading && !data.length && <SkeletonRows />}
            {error && <ErrorState message={t.common.error} onRetry={reload} />}
            {!loading && !error && data.length === 0 && <p className="p-6 text-center text-[13px] text-muted">{t.common.noNotifications}</p>}
            {data.map((n) => {
              const Icon = kindIcon[n.kind]
              return (
                <div
                  key={n.id}
                  className={cn('flex gap-3 rounded-[10px] p-2.5 hover:bg-bg', n.link && 'cursor-pointer')}
                  role={n.link ? 'link' : undefined}
                  tabIndex={n.link ? 0 : undefined}
                  onClick={() => {
                    if (!n.link) return
                    close()
                    navigate(n.link)
                  }}
                  onKeyDown={(e) => {
                    if (n.link && e.key === 'Enter') {
                      close()
                      navigate(n.link)
                    }
                  }}
                >
                  <span
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-[10px]',
                      n.read ? 'bg-line-soft text-muted' : 'bg-ice text-primary',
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
                    <p className="mt-1 text-[11.5px] text-faint">{relativeTime(n.createdAt, locale)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Dropdown>
  )
}

export function Topbar({ title, onMenu, menuOpen }: { menuOpen: boolean; title: string; onMenu: () => void }) {
  const { t } = useI18n()
  const { user, session, logout } = useAuth()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  if (!user) return null
  const name = `${user.firstName} ${user.lastName}`

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-surface/95 sm:backdrop-blur-xl">
      <div className="flex min-h-[var(--header-h)] py-2 items-center gap-3 px-4 md:px-8">
        <IconButton label={t.shell.menu} aria-controls="mobile-navigation" aria-expanded={menuOpen} onClick={onMenu} className="-ml-1 lg:hidden">
          <Menu className="size-5" />
        </IconButton>
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="wrap-anywhere text-[18px] leading-tight font-semibold tracking-[-0.02em] md:text-[20px]">{title}</h1>
          {session?.isDemo && <DemoBadge label={t.common.demo} className="hidden xl:inline-flex" />}
        </div>

        <form
          className="ml-auto hidden w-[280px] shrink-0 xl:block"
          onSubmit={(e) => {
            e.preventDefault()
            if (q.trim()) navigate(`/app/announcements?q=${encodeURIComponent(q.trim())}`)
          }}
          role="search"
        >
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label={t.shell.searchNews}
              placeholder={t.shell.searchNews}
              className="h-10 w-full rounded-[12px] border border-line bg-surface/80 pr-3 pl-10 text-[14px] outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-bright focus:ring-4 focus:ring-bright/12"
            />
          </label>
        </form>

        <div className="ml-auto flex items-center gap-1.5 xl:ml-2">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          <Notifications />
          <Dropdown
            trigger={({ toggle }) => (
              <button
                onClick={toggle}
                className="ml-1 rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-light"
                aria-label={t.common.profile}
              >
                <Avatar name={name} size={36} />
              </button>
            )}
          >
            {(close) => (
              <div className="w-56">
                <div className="border-b border-line-soft px-2.5 pt-1.5 pb-2.5">
                  <p className="truncate text-[14px] font-semibold">{name}</p>
                  <p className="truncate text-[12px] text-muted">{user.email}</p>
                </div>
                <div className="pt-1.5">
                  <MenuItem icon={<UserRound />} onClick={() => (close(), navigate('/app/profile'))}>
                    {t.common.profile}
                  </MenuItem>
                  <MenuItem icon={<Settings />} onClick={() => (close(), navigate('/app/settings'))}>
                    {t.common.settings}
                  </MenuItem>
                  <div className="px-2.5 py-2 sm:hidden">
                    <LanguageSwitcher />
                  </div>
                  <MenuItem icon={<LogOut />} danger onClick={() => (close(), logout())}>
                    {t.common.logout}
                  </MenuItem>
                </div>
              </div>
            )}
          </Dropdown>
        </div>
      </div>
    </header>
  )
}
