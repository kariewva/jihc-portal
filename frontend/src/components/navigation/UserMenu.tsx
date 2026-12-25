import { useNavigate } from 'react-router-dom'
import { LogOut, Settings, UserRound } from 'lucide-react'
import { MenuItem } from '@/components/ui/Dropdown'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'

/** Profile, settings and leaving: the same list under the name in the menu and under the photo on a phone */
export function UserMenu({ close }: { close: () => void }) {
  const { t } = useI18n()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  if (!user) return null
  const go = (to: string) => {
    close()
    navigate(to)
  }
  return (
    <div className="w-56">
      <p className="truncate border-b border-line-soft px-2.5 pt-1 pb-2 text-[13px] text-muted">{user.email}</p>
      <div className="pt-1.5">
        <MenuItem icon={<UserRound />} onClick={() => go('/app/profile')}>
          {t.common.profile}
        </MenuItem>
        <MenuItem icon={<Settings />} onClick={() => go('/app/settings')}>
          {t.common.settings}
        </MenuItem>
        <div className="px-1 py-2 sm:hidden">
          <LanguageSwitcher tone="plain" />
        </div>
        <MenuItem icon={<LogOut />} danger onClick={() => (close(), logout())}>
          {t.common.logout}
        </MenuItem>
      </div>
    </div>
  )
}
