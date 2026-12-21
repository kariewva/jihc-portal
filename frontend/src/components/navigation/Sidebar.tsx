import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronsLeft, LogOut } from 'lucide-react'
import { Logo, LogoMark } from '@/components/shared/Logo'
import { Avatar } from '@/components/shared/Avatar'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { cn } from '@/utils'
import { navFor, type NavItem } from './navConfig'

function Item({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex min-h-11 py-2 items-center gap-3 rounded-[12px] px-3 text-[14px] font-medium transition-colors duration-150',
          isActive ? 'text-deep' : 'text-muted hover:bg-white/70 hover:text-ink',
          collapsed && 'justify-center px-0',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="nav-active"
              className="absolute inset-0 rounded-[12px] bg-white shadow-xs ring-1 ring-light"
              transition={{ type: 'spring', stiffness: 480, damping: 38 }}
            />
          )}
          {isActive && <span className="absolute top-1/2 -left-3 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />}
          <Icon className={cn('relative size-[19px] shrink-0', isActive ? 'text-primary' : 'text-faint group-hover:text-ink')} />
          {!collapsed && <span className="relative text-balance">{item.label}</span>}
          {!collapsed && item.badge && (
            <span className="relative ml-auto rounded-md border border-dashed border-primary/40 px-1.5 text-[10px] font-semibold tracking-wide text-primary uppercase">
              {item.badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

export function SidebarContent({
  collapsed,
  onToggle,
  onNavigate,
}: {
  collapsed: boolean
  onToggle?: () => void
  onNavigate?: () => void
}) {
  const { user, logout } = useAuth()
  const { t } = useI18n()
  if (!user) return null
  const nav = navFor(user.role, t)
  const name = `${user.firstName} ${user.lastName}`
  const sub = user.role === 'student' ? `${t.common.group} ${user.groupName}` : t.auth.roles[user.role][0]

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-[var(--header-h)] shrink-0 items-center px-5', collapsed && 'justify-center px-0')}>
        {collapsed ? <LogoMark /> : <Logo to="/" />}
      </div>

      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto px-3 pt-3" aria-label={t.shell.menu}>
        {nav.main.map((i) => (
          <div key={i.to}>
            {i.section && (collapsed
              ? <div className="mx-3 my-2 border-t border-line" />
              : <p className="px-3 pt-4 pb-1.5 text-xs font-semibold text-muted">{t.shell[i.section]}</p>)}
            <Item item={i} collapsed={collapsed} onNavigate={onNavigate} />
          </div>
        ))}
        <div className="!my-4 mx-3 h-px bg-line" />
        {nav.secondary.map((i) => (
          <Item key={i.to} item={i} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="space-y-2 p-3">
        {onToggle && (
          <button
            onClick={onToggle}
            className={cn(
              'flex h-10 w-full items-center gap-3 rounded-[12px] px-3 text-[13px] font-medium text-muted transition-colors hover:bg-white/70 hover:text-ink',
              collapsed && 'justify-center px-0',
            )}
            aria-label={collapsed ? t.nav.expand : t.nav.collapse}
            title={collapsed ? t.nav.expand : t.nav.collapse}
          >
            <ChevronsLeft className={cn('size-[18px] transition-transform duration-300', collapsed && 'rotate-180')} />
            {!collapsed && t.nav.collapse}
          </button>
        )}
        <div className={cn('flex items-center gap-3 rounded-[14px] border border-white bg-white/70 p-2.5 shadow-xs', collapsed && 'justify-center p-1.5')}>
          <Avatar name={name} size={collapsed ? 34 : 38} />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-ink">{name}</p>
                <p className="truncate text-[12px] text-muted">{sub}</p>
              </motion.div>
            )}
          </AnimatePresence>
          {!collapsed && (
            <button
              onClick={() => logout()}
              aria-label={t.common.logout}
              title={t.common.logout}
              className="flex size-8 items-center justify-center rounded-[9px] text-faint transition-colors hover:bg-error-soft hover:text-error"
            >
              <LogOut className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
