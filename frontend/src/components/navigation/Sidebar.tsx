import { NavLink } from 'react-router-dom'
import { ChevronsUpDown, PanelLeft } from 'lucide-react'
import { Logo, LogoMark } from '@/components/shared/Logo'
import { Avatar } from '@/components/shared/Avatar'
import { Dropdown } from '@/components/ui/Dropdown'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { UserMenu } from './UserMenu'
import { navFor, type NavItem } from './navConfig'

function Item({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group flex min-h-11 items-center gap-3 rounded-[8px] px-3 py-1.5 text-[14px] leading-snug transition-colors duration-150 lg:min-h-9',
          isActive ? 'bg-light font-semibold text-deep' : 'text-ink hover:bg-line-soft',
          collapsed && 'justify-center px-0 lg:min-h-10',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-[18px] shrink-0', isActive ? 'text-deep' : 'text-muted group-hover:text-ink')} strokeWidth={1.75} />
          {!collapsed && <span className="min-w-0">{item.label}</span>}
        </>
      )}
    </NavLink>
  )
}

/** The menu holds only the sections of the role; what concerns the person sits under their name at the bottom */
export function SidebarContent({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const { user } = useAuth()
  const { t } = useI18n()
  if (!user) return null
  const nav = navFor(user, t)
  const name = `${user.firstName} ${user.lastName}`
  const sub = user.role === 'student' ? `${t.common.group} ${user.groupName}` : t.auth.roles[user.role][0]
  const toggleLabel = collapsed ? t.nav.expand : t.nav.collapse

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex shrink-0 items-center justify-between', collapsed ? 'flex-col gap-2 pt-3' : 'h-[var(--header-h)] pr-3 pl-5')}>
        {collapsed ? <LogoMark size={32} /> : <Logo to="/" />}
        {onToggle && (
          <button
            onClick={onToggle}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={toggleLabel}
            className="grid size-9 place-items-center rounded-[8px] text-muted transition-colors hover:bg-line-soft hover:text-ink"
          >
            <PanelLeft className="size-[18px]" strokeWidth={1.75} />
          </button>
        )}
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pt-2 pb-4" aria-label={t.shell.menu}>
        <ul className="space-y-0.5">
          {nav.main.map((i) => (
            <li key={i.to}>
              {i.section && (collapsed ? <div className="mx-3 my-2.5 border-t border-line" /> : <p className="px-3 pt-4 pb-1 text-[13px] text-muted">{t.shell[i.section]}</p>)}
              <Item item={i} collapsed={collapsed} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-line p-2">
        <Dropdown
          side="top"
          align="left"
          trigger={({ toggle, open }) => (
            <button
              onClick={toggle}
              aria-expanded={open}
              aria-label={`${t.common.profile}: ${name}`}
              title={collapsed ? name : undefined}
              className={cn(
                'flex w-full items-center gap-3 rounded-[8px] p-2 text-left transition-colors hover:bg-line-soft',
                open && 'bg-line-soft',
                collapsed && 'justify-center',
              )}
            >
              <Avatar name={name} size={34} />
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] leading-tight font-semibold">{name}</span>
                    <span className="mt-0.5 block truncate text-[13px] leading-tight text-muted">{sub}</span>
                  </span>
                  <ChevronsUpDown className="size-4 shrink-0 text-muted" />
                </>
              )}
            </button>
          )}
        >
          {(close) => (
            <UserMenu
              close={() => {
                close()
                onNavigate?.()
              }}
            />
          )}
        </Dropdown>
      </div>
    </div>
  )
}
