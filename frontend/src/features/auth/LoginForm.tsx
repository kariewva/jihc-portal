import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Checkbox, Field, Input } from '@/components/ui/Input'
import { useI18n } from '@/locales'
import { ApiError } from '@/services/api/client'

export function LoginForm({
  onSubmit,
  onForgot,
}: {
  onSubmit: (v: { email: string; password: string; remember: boolean }) => Promise<void>
  onForgot: () => void
}) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const schema = z.object({
    email: z.string().trim().email(t.auth.errors.email),
    password: z.string().min(6, t.auth.errors.password),
    remember: z.boolean(),
  })
  type Values = z.infer<typeof schema>

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', remember: true } })

  const submit = handleSubmit(async (v) => {
    setFormError(null)
    try {
      await onSubmit(v)
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : t.common.error)
    }
  })

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t.auth.email} htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          placeholder="name@jihc.kz"
          icon={<Mail />}
          aria-invalid={!!errors.email}
          {...register('email')}
        />
      </Field>
      <Field
        label={t.auth.password}
        htmlFor="password"
        error={errors.password?.message}
        aside={
          <button type="button" onClick={onForgot} className="text-[13px] font-medium text-primary hover:text-deep">
            {t.auth.forgot}
          </button>
        }
      >
        <Input
          id="password"
          type={show ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="••••••••"
          icon={<Lock />}
          aria-invalid={!!errors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? t.auth.hide : t.auth.show}
              title={show ? t.auth.hide : t.auth.show}
              className="flex size-8 items-center justify-center rounded-[9px] text-muted transition-colors hover:bg-ice hover:text-ink"
            >
              {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </button>
          }
          {...register('password')}
        />
      </Field>
      <Checkbox id="remember" checked={watch('remember')} onChange={(v) => setValue('remember', v)} label={t.auth.remember} />

      {formError && (
        <p role="alert" className="rounded-[12px] bg-error-soft px-3.5 py-2.5 text-[13px] font-medium text-error">
          {formError}
        </p>
      )}

      <Button variant="glow" type="submit" size="lg" className="w-full" loading={isSubmitting}>
        {t.auth.submit}
      </Button>
    </form>
  )
}
