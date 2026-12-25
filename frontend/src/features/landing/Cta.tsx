import { ArrowRight, PlayCircle } from 'lucide-react'
import { ButtonLink } from '@/components/ui/Button'
import { GlassFan } from '@/components/shared/GlassFan'
import { Reveal } from '@/components/shared/Reveal'
import { useI18n } from '@/locales'

export function Cta() {
  const { t } = useI18n()
  return (
    <section className="relative overflow-hidden border-t border-line/70 bg-hero">
      <div className="grid-bg grid-fade absolute inset-0 opacity-70" aria-hidden />
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-10 px-5 py-20 md:px-8 md:py-24 lg:grid-cols-[1.1fr_1fr_220px]">
        <Reveal>
          <h2 className="text-[clamp(34px,4.6vw,56px)] leading-[1.02] font-semibold tracking-[-0.04em] text-ink">
            {t.landing.ctaTitle} <span className="text-gradient block pb-[0.08em]">{t.landing.ctaTitleAccent}</span>
          </h2>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="max-w-[380px] text-[16px] leading-relaxed text-muted">{t.landing.ctaText}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <ButtonLink variant="glow" to="/login" iconRight={<ArrowRight className="size-4" />}>
              {t.landing.ctaLogin}
            </ButtonLink>
            <ButtonLink to="/login?demo=1" variant="outline" icon={<PlayCircle className="size-4 text-primary" />}>
              {t.landing.ctaDemo}
            </ButtonLink>
          </div>
        </Reveal>
        <div className="hidden lg:block">
          <div className="relative h-[190px]">
            <GlassFan scale={0.4} compact />
          </div>
          <p className="mt-4 ml-auto max-w-[170px] border-l border-line pl-4 text-[13px] leading-snug text-muted">{t.landing.ctaAside}</p>
        </div>
      </div>
    </section>
  )
}
