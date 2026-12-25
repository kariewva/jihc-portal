import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Menu, X } from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import { ButtonLink } from '@/components/ui/Button'
import { useI18n } from '@/locales'
import { cn } from '@/utils'

export function LandingHeader() {
  const { t } = useI18n()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const links = [
    { href: '#top', label: t.nav.home },
    { href: '#features', label: t.nav.features },
    { href: '#students', label: t.nav.forStudents },
    { href: '#teachers', label: t.nav.forTeachers },
  ]

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background,border-color,backdrop-filter] duration-300',
        scrolled || open ? 'border-b border-line/80 bg-white/70 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-[var(--header-h)] max-w-[1240px] items-center justify-between gap-4 px-5 md:px-8">
        <Logo />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-[10px] px-3.5 py-2 text-[14px] font-medium text-muted transition-colors duration-150 hover:bg-white/70 hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          <ButtonLink variant="glow" to="/login" size="sm" className="hidden h-9 sm:inline-flex" iconRight={<ArrowRight className="size-4" />}>
            {t.common.login}
          </ButtonLink>
          <button
            className="flex size-10 items-center justify-center rounded-[11px] text-ink hover:bg-ice lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden lg:hidden"
          >
            <div className="space-y-1 px-5 pt-1 pb-5">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-[12px] px-3 py-3 text-[15px] font-medium text-ink hover:bg-ice"
                >
                  {l.label}
                </a>
              ))}
              <div className="flex items-center justify-between gap-3 pt-3">
                <LanguageSwitcher />
                <ButtonLink variant="glow" to="/login" size="sm" className="h-10 flex-1">
                  {t.common.login}
                </ButtonLink>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
