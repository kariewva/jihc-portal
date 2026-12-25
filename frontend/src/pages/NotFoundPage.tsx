import { ArrowLeft } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { Logo } from '@/components/shared/Logo'
import { useI18n } from '@/locales'

export default function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="bg-hero relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div className="grid-bg grid-fade absolute inset-0" />
      <div className="relative">
        <Logo className="mb-10" />
        <p className="text-gradient text-[clamp(88px,16vw,160px)] leading-none font-semibold tracking-[-0.06em]">404</p>
        <h1 className="mt-4 text-[24px] font-semibold tracking-[-0.02em]">{t.notFound.title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] text-muted">{t.notFound.text}</p>
        <ButtonLink variant="glow" to="/" className="mt-8" icon={<ArrowLeft className="size-4" />}>
          {t.notFound.home}
        </ButtonLink>
      </div>
    </div>
  )
}
