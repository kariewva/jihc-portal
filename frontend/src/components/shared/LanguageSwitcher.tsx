import { motion } from 'motion/react'
import { localeLabels, locales, useI18n } from '@/locales'
import { cn } from '@/utils'
import { useId } from 'react'

/** KZ / RU / EN segmented switch */
export function LanguageSwitcher({ className, tone = 'light' }: { className?: string; tone?: 'light' | 'glass' | 'plain' }) {
  const { locale, setLocale, t } = useI18n()
  const id = useId()
  return (
    <div
      className={cn(
        'inline-flex h-9 items-center rounded-[11px] p-[3px]',
        tone === 'glass' ? 'glass' : tone === 'light' && 'bg-line-soft',
        className,
      )}
      role="radiogroup"
      aria-label={t.shell.language}
    >
      {locales.map((l) => (
        <button
          key={l}
          role="radio"
          aria-checked={locale === l}
          onClick={() => setLocale(l)}
          className={cn(
            'relative h-full w-9 rounded-[8px] text-[12px] font-semibold tracking-wide transition-colors duration-150',
            locale === l ? 'text-deep' : 'text-muted hover:text-ink',
          )}
        >
          {locale === l && (
            <motion.span
              layoutId={`lang-${id}`}
              className={cn('absolute inset-0 rounded-[8px]', tone === 'plain' ? 'bg-line-soft' : 'bg-surface shadow-[0_1px_3px_rgb(16_17_20/0.08)]')}
              transition={{ type: 'spring', stiffness: 500, damping: 36 }}
            />
          )}
          <span className="relative">{localeLabels[l]}</span>
        </button>
      ))}
    </div>
  )
}
