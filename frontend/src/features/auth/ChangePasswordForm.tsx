import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { useL } from '@/features/work/ui'
import { useAuth } from './AuthProvider'

const EMPTY = { current: '', next: '', again: '' }

export function ChangePasswordForm({ temporary, className }: { temporary?: boolean; className?: string }) {
  const L = useL()
  const toast = useToast()
  const { user, changePassword } = useAuth()
  const [v, setV] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (v.next.length < 8) return setError(L('Новый пароль: от 8 символов', 'Жаңа құпиясөз: кемінде 8 таңба', 'New password: at least 8 characters'))
    if (v.next !== v.again) return setError(L('Пароли не совпадают', 'Құпиясөздер сәйкес емес', 'The passwords do not match'))
    setError('')
    setBusy(true)
    try {
      await changePassword(v.current, v.next)
      setV(EMPTY)
      toast({ kind: 'success', title: L('Пароль изменён', 'Құпиясөз өзгерді', 'Password changed') })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const field = (key: keyof typeof EMPTY, label: string, autoComplete: string) => (
    <Field label={label} htmlFor={`pw-${key}`}>
      <Input id={`pw-${key}`} type="password" required maxLength={200} autoComplete={autoComplete} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
    </Field>
  )

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div className="space-y-4">
        {/* tells a password manager whose password this is */}
        <input type="text" name="username" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
        {field(
          'current',
          temporary ? L('Временный пароль', 'Уақытша құпиясөз', 'Temporary password') : L('Текущий пароль', 'Қазіргі құпиясөз', 'Current password'),
          'current-password',
        )}
        {field('next', L('Новый пароль, от 8 символов', 'Жаңа құпиясөз, кемінде 8 таңба', 'New password, at least 8 characters'), 'new-password')}
        {field('again', L('Новый пароль ещё раз', 'Жаңа құпиясөз тағы бір рет', 'New password once more'), 'new-password')}
        {error && (
          <p role="alert" className="text-[14px] font-medium text-error">
            {error}
          </p>
        )}
        <Button type="submit" loading={busy}>
          {L('Сменить пароль', 'Құпиясөзді өзгерту', 'Change password')}
        </Button>
      </div>
    </form>
  )
}
