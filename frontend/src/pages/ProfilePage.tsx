import { useAuth } from '@/features/auth/AuthProvider'
import { Avatar } from '@/components/shared/Avatar'
import { useI18n } from '@/locales'

export default function ProfilePage() {
  const { user, session } = useAuth()
  const { t } = useI18n()
  if (!user) return null
  const name = [user.lastName, user.firstName, user.middleName].filter(Boolean).join(' ')
  const rows = [
    [t.auth.email, user.email],
    [t.ui.role, t.auth.roles[user.role][0]],
    user.groupName && [t.common.group, user.groupName],
    user.department && [t.profile.department, user.department],
    user.position && [t.profile.position, user.position],
  ].filter(Boolean) as [string, string][]

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-5">
        <Avatar name={`${user.firstName} ${user.lastName}`} size={72} />
        <div className="min-w-0">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] sm:text-[36px]">{name}</h2>
          {session?.isDemo && <p className="mt-1 text-[14px] text-muted">{t.profile.demoAccount}</p>}
        </div>
      </div>
      <h3 className="mt-10 border-b border-ink pb-2 text-[15px] font-semibold">{t.profile.personal}</h3>
      <dl className="divide-y divide-line-soft">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-x-6 py-3 text-[15px] sm:grid-cols-[200px_1fr]">
            <dt className="text-muted">{k}</dt>
            <dd className="wrap-anywhere">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[14px] leading-relaxed text-muted">{t.profile.note}</p>
    </div>
  )
}
