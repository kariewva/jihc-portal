import { useState } from 'react'
import { Section, useL } from '@/features/work/ui'
import { Checkbox } from '@/components/ui/Input'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { useToast } from '@/components/ui/Toast'
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm'
import { useAuth } from '@/features/auth/AuthProvider'
import { API_BASE_URL, USE_MOCKS } from '@/services/config'
import { disableDemoClock, enableDemoClock, isDemoClock } from '@/utils/clock'
import { useI18n } from '@/locales'

export default function SettingsPage() {
  const { t } = useI18n()
  const L = useL()
  const { session } = useAuth()
  const toast = useToast()
  const [demoClock, setDemoClock] = useState(isDemoClock())

  return (
    <div className="max-w-2xl space-y-10">
      <Section title={t.landing.language} hint={t.settings.languageSub}>
        <div className="pt-2">
          <LanguageSwitcher />
        </div>
      </Section>

      {session && !session.isDemo && (
        <Section title={L('Пароль', 'Құпиясөз', 'Password')} hint={L('После смены на других устройствах понадобится войти заново', 'Өзгерткеннен кейін басқа құрылғыларда қайта кіру керек болады', 'Other devices will have to sign in again after the change')}>
          <ChangePasswordForm className="max-w-sm pt-4" />
        </Section>
      )}

      {session?.isDemo && (
        <Section title={t.settings.demoClock} hint={t.settings.demoClockSub}>
          <Checkbox
            className="pt-2"
            checked={demoClock}
            onChange={(v) => {
              if (v) enableDemoClock()
              else disableDemoClock()
              setDemoClock(v)
              toast({ kind: 'info', title: v ? t.settings.demoOn : t.settings.demoOff })
            }}
            label={t.settings.demoUse}
            description={t.settings.demoUseDesc}
          />
        </Section>
      )}

      <Section title={t.settings.dataSource} hint={t.settings.forDevs}>
        <dl className="divide-y divide-line-soft text-[15px]">
          <div className="grid gap-x-6 py-3 sm:grid-cols-[200px_1fr]">
            <dt className="text-muted">{t.settings.mode}</dt>
            <dd>{USE_MOCKS ? 'Mock data' : 'Live API'}</dd>
          </div>
          <div className="grid gap-x-6 py-3 sm:grid-cols-[200px_1fr]">
            <dt className="text-muted">API base URL</dt>
            <dd className="wrap-anywhere">{API_BASE_URL}</dd>
          </div>
        </dl>
      </Section>
      <p className="text-[14px] text-muted">{t.settings.sidebarNote}</p>
    </div>
  )
}
