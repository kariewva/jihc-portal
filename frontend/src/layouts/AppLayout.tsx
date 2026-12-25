import { Suspense, useEffect, useState, useRef } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { SidebarContent } from '@/components/navigation/Sidebar'
import { Topbar } from '@/components/navigation/Topbar'
import { titleFor } from '@/components/navigation/navConfig'
import { useAuth } from '@/features/auth/AuthProvider'
import { useI18n } from '@/locales'
import { STORAGE_KEYS } from '@/services/config'
import { X } from 'lucide-react'

export default function AppLayout() {
  const { user } = useAuth()
  const { t } = useI18n()
  const { pathname, state } = useLocation()
  const pageKey = state?.notice ? pathname + state.notice : pathname
  const outlet = useOutlet()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEYS.sidebar) === '1')
  const [mobileOpen, setMobileOpen] = useState(false)

  const drawer = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const panel = drawer.current
    if (!panel || !mobileOpen) return
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileOpen(false)
    }
    panel.showModal()
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      desktop.removeEventListener('change', closeOnDesktop)
      panel.close()
    }
  }, [mobileOpen])

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sidebar, collapsed ? '1' : '0')
  }, [collapsed])

  // a new page closes the mobile menu (adjusting state during render, no extra effect pass)
  const [shownPath, setShownPath] = useState(pathname)
  if (shownPath !== pathname) {
    setShownPath(pathname)
    setMobileOpen(false)
  }
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pageKey])

  if (!user) return null
  const title = titleFor(pathname, user, t)

  return (
    <div className="workspace min-h-dvh bg-surface has-[.tinted]:bg-[#f4f6fa]" data-compact={collapsed}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--rail)] border-r border-line bg-[var(--nav-bg)] lg:block">
        <SidebarContent collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      </aside>
      <dialog
        ref={drawer}
        id="mobile-navigation"
        aria-label={t.shell.menu}
        onCancel={() => setMobileOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setMobileOpen(false)
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(304px,90vw)] bg-[var(--nav-bg)] text-ink shadow-pop backdrop:bg-ink/35"
      >
        {mobileOpen && (
          <div className="relative h-full">
            <button
              aria-label={t.common.close}
              onClick={() => setMobileOpen(false)}
              className="absolute top-2 right-3 grid size-11 place-items-center rounded-[8px] hover:bg-line-soft"
            >
              <X className="size-5" />
            </button>
            <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        )}
      </dialog>
      <div className="workspace-body relative lg:pl-[var(--rail)]">
        <Topbar menuOpen={mobileOpen} title={title} onMenu={() => setMobileOpen(true)} />
        <AnimatePresence mode="wait">
          <motion.main
            key={pageKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto w-full max-w-[var(--content-width)] px-4 pt-6 pb-16 md:px-8 md:pt-8"
          >
            {/* pages load lazily: keep the shell (sidebar, menu, top bar) on screen while one loads */}
            <Suspense
              fallback={
                <div className="flex min-h-[50vh] items-center justify-center">
                  <span className="size-6 animate-spin rounded-full border-2 border-light border-t-primary" />
                </div>
              }
            >
              {outlet}
            </Suspense>
          </motion.main>
        </AnimatePresence>
      </div>
    </div>
  )
}
