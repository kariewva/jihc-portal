import { useI18n } from '@/locales'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/utils'

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const { t } = useI18n()
  const heading = useId()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const trigger = document.activeElement
    panel.current?.focus()
    return () => {
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-ink/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            ref={panel}
            tabIndex={-1}
            aria-labelledby={title ? heading : undefined}
            onKeyDown={(event) => {
              if (event.key !== 'Tab') return
              const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
                'button, input, select, textarea, a[href], [tabindex]',
              )).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length)
              const first = controls[0]
              const last = controls.at(-1)
              const edge = event.shiftKey ? first : last
              if (!first || event.target === edge || event.target === event.currentTarget) {
                event.preventDefault()
                const next = event.shiftKey ? last : first
                next?.focus()
              }
            }}
            role="dialog"
            aria-modal="true"
            className={cn(
              'relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[14px] bg-surface shadow-pop outline-none sm:rounded-[14px]',
              { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' }[size],
            )}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {(title || description) && (
              <div className="flex items-start justify-between gap-4 border-b border-line-soft px-6 pt-5 pb-4">
                <div>
                  {title && <h2 id={heading} className="text-[20px] leading-tight font-semibold tracking-[-0.02em]">{title}</h2>}
                  {description && <p className="mt-1 text-[14px] text-muted">{description}</p>}
                </div>
                <button
                  onClick={onClose}
                  aria-label={t.common.close}
                  className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-line-soft hover:text-ink"
                >
                  <X className="size-[18px]" />
                </button>
              </div>
            )}
            <div className="scrollbar-thin overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-line-soft bg-bg/60 px-6 py-4">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
