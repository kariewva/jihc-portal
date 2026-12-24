import { motion } from 'motion/react'
import { CheckCircle2, Copy, Info } from 'lucide-react'
import { LogoMark } from '@/components/shared/Logo'
import { Reveal } from '@/components/shared/Reveal'
import { useI18n } from '@/locales'
import { SectionHeading } from './Features'

/** made-up values, in the shape the curator sees them */
const rows = [
  ['iin', '000000 000017'],
  ['name', 'Сапарова А.'],
  ['group', '3F-1'],
  ['phone', '+7 700 000 00 16'],
] as const

function PortalCard() {
  const { t } = useI18n()
  return (
    <div className="relative w-full max-w-[340px] shrink-0 md:w-[300px] rounded-[20px] border border-white bg-white/90 p-5 shadow-lift backdrop-blur">
      <div className="mb-4 flex items-center gap-2.5">
        <LogoMark size={28} />
        <div>
          <p className="text-[14px] font-semibold">JIHC Portal</p>
          <p className="text-[12px] text-muted">{t.showcase.package}</p>
        </div>
      </div>
      <div className="overflow-hidden rounded-[12px] border border-line-soft">
        {rows.map(([n, v], i) => (
          <motion.div
            key={n}
            initial={{ opacity: 0, x: -8 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 + i * 0.08 }}
            className="flex items-center justify-between border-b border-line-soft px-3.5 py-2.5 text-[13px] last:border-0"
          >
            <span className="text-muted">{t.showcase.fields[n]}</span>
            <span className="tabular font-medium text-ink">{v}</span>
          </motion.div>
        ))}
      </div>
      <div className="mt-4 flex h-10 items-center justify-center gap-2 rounded-[11px] bg-accent text-[13px] font-medium text-white shadow-glow">
        <Copy className="size-4" /> {t.showcase.copyFields}
      </div>
    </div>
  )
}

function PlatformCard({ name, delay }: { name: string; delay: number }) {
  const { t } = useI18n()
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay }}
      className="flex w-full max-w-[280px] md:w-[250px] items-center gap-3 rounded-[16px] border border-white bg-white/90 p-4 shadow-card backdrop-blur"
    >
      <span className="flex size-11 items-center justify-center rounded-[12px] bg-ink text-[15px] font-bold text-white">
        {name[0]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">{name}</p>
        <p className="mt-0.5 flex items-center gap-1 text-[12.5px] font-medium text-success">
          <CheckCircle2 className="size-3.5" /> {t.showcase.accepted}
        </p>
      </div>
    </motion.div>
  )
}

/** Animated connector lines between portal and platforms */
function Connector() {
  return (
    <svg viewBox="0 0 160 220" className="hidden h-[220px] w-[160px] shrink-0 md:block" aria-hidden>
      <defs>
        <linearGradient id="cn" x1="0" x2="1">
          <stop offset="0" stopColor="#5B9CFF" stopOpacity="0.2" />
          <stop offset="1" stopColor="#2563EB" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {['M0 110 C 70 110, 80 50, 160 50', 'M0 110 C 70 110, 80 170, 160 170'].map((d, i) => (
        <g key={i}>
          <path d={d} fill="none" stroke="url(#cn)" strokeWidth="2" strokeDasharray="4 6" />
          <circle r="4.5" fill="#2563EB">
            <animateMotion dur={`${2.2 + i * 0.4}s`} repeatCount="indefinite" path={d} />
          </circle>
        </g>
      ))}
      <circle cx="0" cy="110" r="5" fill="#fff" stroke="#2563EB" strokeWidth="2" />
    </svg>
  )
}

export function Integrations() {
  const { t } = useI18n()
  return (
    <section id="integrations" className="relative overflow-hidden py-24 md:py-32">
      <div className="absolute inset-0 bg-hero opacity-70" aria-hidden />
      <div className="grid-bg absolute inset-0 opacity-70 [mask-image:linear-gradient(to_bottom,transparent,#000_20%,#000_80%,transparent)]" aria-hidden />
      <div className="relative mx-auto max-w-[1240px] px-5 md:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionHeading
              eyebrow={t.landing.integrationsEyebrow}
              title={t.landing.integrationsTitle}
              accent={t.landing.integrationsTitleAccent}
              text={t.landing.integrationsText}
            />
            <Reveal delay={0.1}>
              <ol className="mt-9 space-y-3">
                {t.landing.integrationSteps.map((s, i) => (
                  <li key={i} className="flex items-center gap-3.5">
                    <span className="tabular flex size-8 shrink-0 items-center justify-center rounded-full border border-[#c5dcff] bg-white text-[13px] font-semibold text-primary">
                      {i + 1}
                    </span>
                    <span className="text-[15px] font-medium text-ink">{s}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-8 flex max-w-[480px] items-start gap-2.5 rounded-[14px] border border-dashed border-primary/30 bg-white/70 p-4 text-[13.5px] leading-relaxed text-muted">
                <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                {t.landing.integrationsNote}
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.15} className="flex flex-col items-center gap-6 md:flex-row md:justify-center md:gap-0">
            <PortalCard />
            <Connector />
            <div className="flex w-full flex-col items-center gap-4 md:w-auto">
              <PlatformCard name="Balazhan" delay={0.3} />
              <PlatformCard name="SmartNation" delay={0.45} />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
