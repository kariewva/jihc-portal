import { localizeDemo } from '@/mocks/demoI18n'
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { GlassScene } from '@/components/shared/GlassScene'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { homeFor, useAuth } from '@/features/auth/AuthProvider'
import { LoginForm } from '@/features/auth/LoginForm'
import { DemoAccess } from '@/features/auth/DemoAccess'
import { authService } from '@/services/auth.service'
import { useI18n } from '@/locales'
import type { Session } from '@/types'

function ForgotPassword({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const close = () => {
    onClose()
    setTimeout(() => setState('idle'), 300)
  }
  return (
    <Modal open={open} onClose={close} title={t.auth.resetTitle} description={t.auth.resetText} size="sm">
      {state === 'done' ? (
        <div className="flex items-start gap-3 rounded-[14px] bg-success-soft p-4 text-[14px] text-success">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          {t.auth.resetDone}
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!/\S+@\S+\.\S+/.test(email)) return
            setState('sending')
            await authService.requestPasswordReset(email)
            setState('done')
          }}
        >
          <Field label={t.auth.email} htmlFor="reset-email">
            <Input
              id="reset-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              icon={<Mail />}
              placeholder="name@jihc.kz"
            />
          </Field>
          <Button variant="glow" type="submit" className="w-full" loading={state === 'sending'}>
            {t.auth.resetSend}
          </Button>
        </form>
      )}
    </Modal>
  )
}

export default function LoginPage() {
  const { t } = useI18n()
  const { user, login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const location = useLocation()
  const [params] = useSearchParams()
  const [forgot, setForgot] = useState(false)

  if (user) return <Navigate to={homeFor[user.role]} replace />

  const go = (s: Session) => {
    toast({
      kind: 'success',
      title: `${t.auth.welcome}, ${(s.isDemo ? localizeDemo(s.user) : s.user).firstName}!`,
      text: s.isDemo ? t.common.demoMode : undefined,
    })
    const from = (location.state as { from?: string } | null)?.from
    navigate(from && from.startsWith('/app') ? from : homeFor[s.user.role], { replace: true })
  }

  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[1fr_minmax(480px,560px)] xl:grid-cols-[1.15fr_minmax(520px,600px)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-hero lg:block">
        <div className="grid-bg grid-fade absolute inset-0" />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <Logo />
          <div className="relative my-4 min-h-[280px] flex-1">
            <GlassScene variant="hero" className="scale-[0.95]" />
          </div>
          <div className="max-w-[460px]">
            <h2 className="text-[clamp(32px,3vw,44px)] leading-[1.05] font-semibold tracking-[-0.035em]">
              {t.landing.heroTitle1} <span className="text-gradient">{t.landing.heroTitle2}</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted">{t.landing.heroText}</p>
          </div>
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-col px-5 py-6 sm:px-10 lg:border-l lg:border-line/70 lg:bg-surface">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-lg py-1 pr-2 text-[13px] font-medium text-muted hover:text-ink">
            <ArrowLeft className="size-4" />
            {t.auth.back}
          </Link>
          <LanguageSwitcher />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10"
        >
          <Logo className="mb-8 lg:hidden" />
          <h1 className="text-[clamp(28px,3vw,34px)] font-semibold tracking-[-0.03em]">{t.auth.title}</h1>
          <p className="mt-2 mb-8 text-[15px] text-muted">{t.auth.subtitle}</p>

          <LoginForm onSubmit={async (v) => go(await login(v))} onForgot={() => setForgot(true)} />

          <div className="my-6 flex items-center gap-3 text-[12px] font-medium text-faint uppercase">
            <span className="h-px flex-1 bg-line" />
            {t.auth.or}
            <span className="h-px flex-1 bg-line" />
          </div>

          <DemoAccess highlight={params.get('demo') === '1'} onPick={async (r, gender) => go(await demoLogin(r, gender))} />
          <p className="mt-3 text-center text-[12px] text-faint">{t.auth.demoHint}</p>
        </motion.div>
      </main>

      <ForgotPassword open={forgot} onClose={() => setForgot(false)} />
    </div>
  )
}
