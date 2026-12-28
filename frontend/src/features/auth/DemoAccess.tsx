import { useState } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, BookOpen, CalendarRange, ChartColumn, ChevronDown, FilePen, FileText, HeartHandshake, GraduationCap, Landmark, Loader2, Presentation, Stethoscope, UserCheck, Users, Wallet, Wrench } from 'lucide-react'
import type { Gender, Role } from '@/types'
import { DemoBadge } from '@/components/ui/Badge'
import { useI18n } from '@/locales'
import { ApiError } from '@/services/api/client'
import { cn } from '@/utils'

const icons: Record<Role, typeof GraduationCap> = {
  student: GraduationCap,
  teacher: Presentation,
  tutor: HeartHandshake,
  admin: Landmark,
  parent: Users,
  applicant: FilePen,
  admission: UserCheck,
  office: FileText,
  facilities: Wrench,
  accountant: Wallet,
  psychologist: HeartHandshake,
  medic: Stethoscope,
  librarian: BookOpen,
  director: ChartColumn,
  deputy: CalendarRange,
}
/** the roles people meet first stay on top, the services of the college are one click away */
const MAIN: Role[] = ['student', 'parent', 'teacher', 'tutor', 'accountant', 'deputy', 'director', 'admin']
const SERVICES: Role[] = ['applicant', 'admission', 'office', 'facilities', 'librarian', 'psychologist', 'medic']

export function DemoAccess({ onPick, highlight }: { onPick: (r: Role, gender?: Gender) => Promise<void>; highlight?: boolean }) {
  const { t, locale } = useI18n()
  const [gender, setGender] = useState<Gender>('male')
  const labels = { ru: ['Юноши', 'Девушки'], kz: ['Ұлдар', 'Қыздар'], en: ['Boys', 'Girls'] }[locale]
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState<Role | null>(null)
  const [error, setError] = useState<{ role: Role; text: string }>()

  const pick = async (r: Role) => {
    setBusy(r)
    setError(undefined)
    try {
      await onPick(r, r === 'tutor' ? gender : undefined)
    } catch (e) {
      setError({ role: r, text: e instanceof ApiError ? e.message : t.common.error })
    } finally {
      setBusy(null)
    }
  }

  return (
    <motion.section
      id="demo"
      aria-labelledby="demo-title"
      animate={highlight ? { boxShadow: ['0 0 0 0 rgba(52,120,255,0)', '0 0 0 6px rgba(52,120,255,0.18)', '0 0 0 0 rgba(52,120,255,0)'] } : undefined}
      transition={{ duration: 1.4, repeat: 1 }}
      className="rounded-[18px] border border-dashed border-[#bcd3f5] bg-ice/60 p-4"
    >
      <div className="mb-3 flex items-center gap-2">
        <h2 id="demo-title" className="text-[14px] font-semibold text-ink">
          {t.auth.demoTitle}
        </h2>
        <DemoBadge />
      </div>
      <p className="mb-3.5 text-[12.5px] leading-relaxed text-muted">{t.auth.demoText}</p>
      <div className="grid gap-2">
        {[...MAIN, ...(more ? SERVICES : [])].map((r) => {
          const Icon = icons[r]
          const [title, desc] = t.auth.roles[r]
          return (
            <div key={r}>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => pick(r)}
              className={cn(
                'group flex w-full items-center gap-3 rounded-[13px] border border-line bg-surface px-3.5 py-3 text-left transition-all duration-200 hover:border-[#b7cff3] hover:shadow-card disabled:opacity-70',
                busy === r && 'border-bright',
              )}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-ice text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-white">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-ink">{title}{r === 'tutor' && ' · ' + labels[gender === 'male' ? 0 : 1]}</span>
                <span className="block truncate text-[12.5px] text-muted">{desc}</span>
              </span>
              {busy === r ? (
                <Loader2 className="size-4 animate-spin text-primary" />
              ) : (
                <ArrowRight className="size-4 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
              )}
            </button>
            {error?.role === r && <p role="alert" className="mt-1 rounded-[12px] bg-error-soft px-3.5 py-2.5 text-[13px] font-medium text-error">{error.text}</p>}
            {r === 'tutor' && <div className="mt-1 flex gap-2">
              {(['male', 'female'] as const).map((g, i) => <button type="button" key={g}
                disabled={!!busy} aria-pressed={gender === g} onClick={() => setGender(g)}
                className={cn('flex-1 rounded-lg py-1.5 text-xs font-medium', gender === g ? 'bg-primary text-white' : 'bg-surface text-muted')}>
                {labels[i]}
              </button>)}
            </div>}
            </div>
          )
        })}
      </div>
      <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)}
        className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-medium text-primary hover:bg-surface">
        {more ? { ru: 'Скрыть службы', kz: 'Қызметтерді жасыру', en: 'Hide services' }[locale] : { ru: 'Приём и службы колледжа', kz: 'Қабылдау және колледж қызметтері', en: 'Admission and college services' }[locale]}
        <ChevronDown className={cn('size-4 transition-transform', more && 'rotate-180')} />
      </button>
    </motion.section>
  )
}
