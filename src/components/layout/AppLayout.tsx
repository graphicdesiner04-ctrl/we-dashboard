import { Fragment, Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { DesktopSidebar, MobileDrawer } from './Sidebar'
import TopBar from './TopBar'
import { BottomNav } from './BottomNav'
import ErrorBoundary from '@/components/ui/ErrorBoundary'
import { useRegion } from '@/context/RegionContext'
import { useLanguage } from '@/context/LanguageContext'
import { STORAGE_ERROR_EVENT } from '@/lib/storage'
import { NAV } from '@/lib/nav'

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen]   = useState(false)
  const [saveFailed, setSaveFailed]   = useState(false)
  const { region }   = useRegion()
  const { lang }     = useLanguage()
  const { pathname } = useLocation()

  useEffect(() => {
    const show = () => setSaveFailed(true)
    window.addEventListener(STORAGE_ERROR_EVENT, show)
    return () => window.removeEventListener(STORAGE_ERROR_EVENT, show)
  }, [])

  useEffect(() => {
    const page = NAV.find(n => n.path === pathname)
    document.title = page ? `${page[lang]} | WE Support` : 'WE Support'
  }, [pathname, lang])

  return (
    // direction: ltr on the outer shell so the sidebar sits on the physical LEFT.
    // The content column overrides back to RTL for Arabic layout.
    <div className="flex min-h-screen" style={{ direction: 'ltr', background: 'var(--bg-base)' }}>
      <DesktopSidebar />

      <div className="flex-1 flex flex-col min-w-0" style={{ direction: 'rtl' }}>
        <TopBar onMenuClick={() => setDrawerOpen(true)} />
        {saveFailed && (
          <div role="alert" className="flex items-center gap-3 px-4 py-3 text-sm font-semibold"
            style={{ background: 'var(--bg-elevated)', color: 'var(--bad-text)', borderBottom: '1px solid var(--border)' }}>
            <span className="flex-1">آخر تعديل ما اتحفظش: مساحة التخزين في المتصفح ممتلئة أو مقفولة. خد نسخة احتياطية من القائمة قبل ما تقفل الصفحة.</span>
            <button onClick={() => setSaveFailed(false)} className="px-3 py-1.5 rounded-lg hover:bg-elevated">إخفاء</button>
          </div>
        )}
        {/* pb-24 on mobile = space for the bottom nav bar */}
        <main className="flex-1 min-w-0 p-3 md:p-6 pb-24 md:pb-6">
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<p role="status" className="text-sm text-secondary p-8 text-center">جاري فتح الصفحة…</p>}>
              {/* A page never carries one region's state into the other. */}
              <Fragment key={region}><Outlet /></Fragment>
            </Suspense>
          </ErrorBoundary>
          <p className="text-center text-xs mt-8 pb-2 text-tertiary">
            تم التصميم بواسطة م.أحمد حسن بهاء
          </p>
        </main>
      </div>

      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <BottomNav onMoreClick={() => setDrawerOpen(true)} />
    </div>
  )
}
