import { Logo } from '@/components/shared/Logo'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/AuthProvider'
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm'
import { useL } from '@/features/work/ui'

/** The first screen after a sign-in with a temporary password; the backend answers nothing else until it is changed */
export default function NewPasswordPage() {
  const L = useL()
  const { logout } = useAuth()
  return (
    <main className="flex min-h-dvh flex-col bg-surface px-5 py-6 sm:px-10">
      <div className="flex items-center justify-between">
        <Logo />
        <LanguageSwitcher />
      </div>
      <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
        <h1 className="text-[clamp(26px,3vw,32px)] font-semibold tracking-[-0.03em]">{L('Придумайте новый пароль', 'Жаңа құпиясөз ойлап табыңыз', 'Choose a new password')}</h1>
        <p className="mt-2 mb-8 text-[15px] text-muted">
          {L(
            'Вы вошли с временным паролем. Портал откроется, когда вы его смените.',
            'Сіз уақытша құпиясөзбен кірдіңіз. Оны өзгерткен соң портал ашылады.',
            'You signed in with a temporary password. The portal opens once you change it.',
          )}
        </p>
        <ChangePasswordForm temporary />
        <Button variant="ghost" className="mt-3 self-start" onClick={() => void logout()}>
          {L('Выйти', 'Шығу', 'Sign out')}
        </Button>
      </div>
    </main>
  )
}
