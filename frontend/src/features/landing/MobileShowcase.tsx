import { motion } from 'motion/react'
import { Bell, CalendarDays, Check, Clock3, Home, MapPin, Megaphone, Wallet, User } from 'lucide-react'
import type { ReactNode } from 'react'
import { LogoMark } from '@/components/shared/Logo'
import { Reveal } from '@/components/shared/Reveal'
import { useI18n } from '@/locales'
import { SectionHeading } from './Features'

const timeline = [
  { t: '08:30', s: 'web', r: '305', state: 'done' },
  { t: '10:20', s: 'web', r: 'lab', state: 'now' },
  { t: '12:00', s: 'math', r: '214', state: 'next' },
] as const

/** Pure-CSS phone mockup rendering a miniature of the real student screen */
function Phone() {
  const { t } = useI18n()
  const sc = t.showcase
  return (
    <div className="relative mx-auto w-[300px] sm:w-[320px]">
      <div className="absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgba(52,120,255,0.3),transparent_65%)] blur-2xl" aria-hidden />
      <div className="relative rounded-[48px] bg-gradient-to-b from-[#1b2233] to-[#0d1220] p-[10px] shadow-[0_50px_100px_-30px_rgba(23,71,209,0.5),inset_0_0_0_1.5px_rgba(255,255,255,0.12)]">
        <div className="relative h-[620px] overflow-hidden rounded-[39px] bg-bg">
          {/* dynamic island */}
          <div className="absolute top-2.5 left-1/2 z-20 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-[#0d1220]" />
          {/* status bar */}
          <div className="flex h-11 items-end justify-between px-7 pb-1 text-[11px] font-semibold text-ink">
            <span>9:41</span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-3.5 rounded-[2px] border border-ink/70" />
            </span>
          </div>
          <div className="space-y-3 px-4 pt-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LogoMark size={24} />
                <span className="text-[13px] font-semibold">JIHC Portal</span>
              </div>
              <span className="relative flex size-8 items-center justify-center rounded-full bg-white shadow-xs">
                <Bell className="size-4 text-muted" />
                <span className="absolute top-1.5 right-2 size-1.5 rounded-full bg-error" />
              </span>
            </div>
            <div>
              <p className="text-[11px] text-muted">{sc.friday}</p>
              <p className="text-[19px] font-semibold tracking-[-0.02em]">{sc.greeting}</p>
            </div>
            <div className="relative overflow-hidden rounded-[18px] bg-accent p-4 text-white shadow-glow">
              <div className="grid-bg absolute inset-0 opacity-25 invert" />
              <p className="relative text-[11px] font-medium text-white/80">{sc.nowUntil}</p>
              <p className="relative mt-1 text-[15px] font-semibold">{sc.web}</p>
              <p className="relative mt-2 flex items-center gap-1 text-[11px] text-white/85">
                <MapPin className="size-3" /> {sc.lab} · Жумабеков Е.С.
              </p>
              <div className="relative mt-3 h-1 rounded-full bg-white/25">
                <motion.div
                  className="h-full rounded-full bg-white"
                  initial={{ width: '10%' }}
                  whileInView={{ width: '58%' }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.6, ease: 'easeOut' }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[14px] bg-white p-3 shadow-xs">
                <p className="text-[10.5px] text-muted">{t.common.average}</p>
                <p className="tabular mt-0.5 text-[20px] font-semibold">86.4</p>
              </div>
              <div className="rounded-[14px] bg-white p-3 shadow-xs">
                <p className="text-[10.5px] text-muted">{t.common.attendance}</p>
                <p className="tabular mt-0.5 text-[20px] font-semibold text-success">94%</p>
              </div>
            </div>
            <div className="rounded-[16px] bg-white p-3.5 shadow-xs">
              <p className="mb-2.5 text-[12px] font-semibold">{t.common.today}</p>
              <div className="relative space-y-3 pl-4">
                <span className="absolute top-1 bottom-1 left-[3px] w-px bg-line" />
                {timeline.map((l) => (
                  <div key={l.t} className="relative">
                    <span
                      className={
                        'absolute top-1 -left-4 flex size-[7px] items-center justify-center rounded-full ' +
                        (l.state === 'now' ? 'bg-primary ring-4 ring-primary/15' : l.state === 'done' ? 'bg-[#9fb3d1]' : 'bg-white ring-1 ring-line')
                      }
                    />
                    <p className="tabular text-[10px] text-muted">{l.t}</p>
                    <p className={'text-[12px] font-medium ' + (l.state === 'done' ? 'text-muted' : 'text-ink')}>
                      {sc[l.s]} <span className="font-normal text-muted">· {l.r === 'lab' ? sc.lab : l.r}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* tab bar */}
          <div className="absolute inset-x-3 bottom-3 flex h-14 items-center justify-around rounded-[20px] border border-white bg-white/85 shadow-card backdrop-blur">
            {[Home, CalendarDays, Megaphone, User].map((I, i) => (
              <span key={i} className={'flex size-10 items-center justify-center rounded-xl ' + (i === 0 ? 'bg-ice text-primary' : 'text-faint')}>
                <I className="size-[18px]" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function FloatChip({ icon, title, text, className, delay }: { icon: ReactNode; title: string; text: string; className: string; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay }}
      className={'absolute z-10 hidden items-center gap-3 rounded-[18px] border border-white bg-white/75 py-3 pr-5 pl-3 shadow-lift backdrop-blur-xl sm:flex ' + className}
      style={{ animation: `float 8s ease-in-out ${-delay * 4}s infinite` }}
    >
      <span className="flex size-9 items-center justify-center rounded-[11px] bg-accent text-white shadow-glow [&_svg]:size-[17px]">{icon}</span>
      <span>
        <span className="block text-[13.5px] font-semibold text-ink">{title}</span>
        <span className="block text-[12px] text-muted">{text}</span>
      </span>
    </motion.div>
  )
}

export function MobileShowcase() {
  const { t } = useI18n()
  return (
    <section className="relative overflow-hidden border-t border-line/70 bg-[linear-gradient(180deg,#F7F9FD_0%,#EAF2FF_100%)] py-24 md:py-32">
      <div className="relative mx-auto grid max-w-[1240px] items-center gap-16 px-5 md:px-8 lg:grid-cols-2">
        <Reveal className="relative order-2 xl:pr-[150px]">
          <FloatChip
            icon={<Clock3 />}
            title={t.landing.mobileChips.next[0]}
            text={t.landing.mobileChips.next[1]}
            className="top-[22%] left-0 xl:-left-6"
            delay={0.2}
          />
          <FloatChip
            icon={<Wallet />}
            title={t.landing.mobileChips.sync[0]}
            text={t.landing.mobileChips.sync[1]}
            className="top-[8%] right-0 xl:right-[90px]"
            delay={0.35}
          />
          <Phone />
          <p className="absolute right-0 bottom-[18%] hidden max-w-[140px] border-l border-line pl-4 text-[13px] leading-snug text-muted xl:block">
            {t.landing.mobileAside}
          </p>
        </Reveal>
        <div className="order-1">
          <SectionHeading
            eyebrow={t.landing.mobileEyebrow}
            title={t.landing.mobileTitle}
            accent={t.landing.mobileTitleAccent}
            text={t.landing.mobileText}
          />
          <Reveal delay={0.1}>
            <ul className="mt-8 space-y-3">
              {t.landing.mobilePoints.map((p) => (
                <li key={p} className="flex items-center gap-3 border-b border-line-soft pb-3 text-[15px] font-medium text-ink last:border-0">
                  <span className="flex size-6 items-center justify-center rounded-full bg-ice text-primary">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
