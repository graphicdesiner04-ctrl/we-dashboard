import { mergePack, PACK_KEY } from '@/lib/dataPack'
import { todayISO } from '@/lib/dates'
import { useEffect, useState, useRef } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  ChevronLeft, ChevronRight, X, LogOut, Download, FolderOpen,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useAuth }     from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { NAV, type NavItem } from '@/lib/nav'
import { storage } from '@/lib/storage'

// ── Backup / Restore ──────────────────────────────────────────────────────

const STORAGE_PREFIX = 'we-ts-'

function exportBackup() {
  const data: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key || !key.startsWith(STORAGE_PREFIX)) continue
    try { data[key] = JSON.parse(localStorage.getItem(key)!) }
    catch { data[key] = localStorage.getItem(key) }
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = `we-dashboard-backup-${todayISO()}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function importBackup(file: File) {
  let entries: [string, unknown][]
  try {
    const data = JSON.parse(await file.text()) as Record<string, unknown>
    entries = Object.entries(data).filter(([key]) => key.startsWith(STORAGE_PREFIX))
  } catch {
    alert('الملف تالف أو مش نسخة احتياطية من الموقع. اختار ملف اسمه يبدأ بـ we-dashboard-backup.')
    return
  }
  if (entries.length === 0) { alert('الملف ده مفيهوش بيانات من الموقع.'); return }
  if (entries.some(([key]) => key === PACK_KEY)) {
    if (!window.confirm(`الملف «${file.name}» هيكمّل البيانات الناقصة بس، ومش هيغيّر حاجة عدّلتها أو حذفتها. تكمل؟`)) return
    entries = mergePack(entries)
  } else if (!window.confirm(`الاستعادة هتستبدل البيانات الحالية ببيانات الملف «${file.name}». لو محتاج الحالية، خد نسخة احتياطية منها الأول. تكمل؟`)) return

  // Keep the current values, to put them back if the browser runs out of space halfway.
  const before = entries.map(([key]) => [key, localStorage.getItem(key)] as const)
  try {
    for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value))
  } catch {
    for (const [key] of before) localStorage.removeItem(key)
    for (const [key, old] of before) if (old !== null) localStorage.setItem(key, old)
    alert('مساحة التخزين مش مكفية النسخة دي، ورجّعنا بياناتك زي ما كانت.')
    return
  }
  window.location.reload()
}



// ── Logo ring ─────────────────────────────────────────────────────────────

function LogoRing({ size = 46 }: { size?: number }) {
  return (
    <div
      className="rounded-full flex-shrink-0"
      style={{ width: size, height: size, border: '2px dashed rgba(255,255,255,0.18)', padding: 3 }}
    >
      <div
        className="w-full h-full rounded-full flex items-center justify-center font-black text-white"
        style={{
          background: 'linear-gradient(135deg,#6B21A8 0%,#4C1D95 100%)',
          fontSize: Math.round(size * 0.28),
          letterSpacing: '-0.02em',
        }}
      >
        WE
      </div>
    </div>
  )
}

// ── Active nav link ───────────────────────────────────────────────────────

function ActiveLink({ path, icon: Icon, ar, en, collapsed, onClick }: NavItem & { collapsed: boolean; onClick?: () => void }) {
  const { lang } = useLanguage()
  const label = lang === 'en' ? en : ar
  return (
    <NavLink
      to={path}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      onClick={onClick}
      className={({ isActive }) =>
        clsx(
          'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-150',
          collapsed && 'justify-center px-2',
          isActive ? 'text-white' : 'hover:bg-white/5 hover:text-white/85',
        )
      }
      style={({ isActive }) =>
        isActive
          ? { background: 'rgba(107,33,168,0.42)', color: '#fff' }
          : { color: 'rgba(255,255,255,0.72)' }
      }
    >
      {({ isActive }) => (
        <>
          {isActive && !collapsed && (
            <span
              className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-r-full"
              style={{ background: '#6B21A8' }}
            />
          )}
          <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} color={isActive ? '#C084FC' : 'currentColor'} />
          {!collapsed && <span>{label}</span>}
        </>
      )}
    </NavLink>
  )
}

// ── Sidebar content ───────────────────────────────────────────────────────

function SidebarContent({
  collapsed = false,
  onClose,
}: {
  collapsed?: boolean
  onClose?: () => void
}) {
  const { session, logout } = useAuth()
  const { t, lang } = useLanguage()
  const isAr = lang === 'ar'
  const navigate  = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)

  const name    = session?.name ?? ''
  const initial = name.trim().charAt(0).toUpperCase()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      {/* Logo / Brand */}
      <div
        className={clsx(
          'flex items-center gap-3 py-5 border-b',
          collapsed ? 'justify-center px-3' : 'px-4',
          onClose && 'pr-2',
        )}
        style={{ borderColor: 'rgba(255,255,255,0.07)' }}
      >
        <LogoRing size={collapsed ? 38 : 46} />
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <p className="text-white font-black text-sm leading-snug">WE Technical</p>
            <p className="text-white font-black text-sm leading-snug">Support</p>
            <p className="text-[11px] font-semibold mt-0.5" style={{ color: '#C084FC' }}>Dashboard</p>
          </div>
        )}
        {onClose && (
          <button
            onClick={onClose}
            aria-label={isAr ? 'إغلاق القائمة' : 'Close menu'}
            className="p-2.5 rounded-lg flex-shrink-0 transition-colors hover:bg-white/8"
            style={{ color: 'rgba(255,255,255,0.7)' }}
          >
            <X size={17} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {NAV.map(item => (
          <ActiveLink key={item.path} {...item} collapsed={collapsed} onClick={onClose} />
        ))}
      </nav>

      {/* Backup / Restore */}
      {!collapsed && (
        <div
          className="px-3 py-2 border-t"
          style={{ borderColor: 'rgba(255,255,255,0.07)' }}
        >
          <p className="text-[11px] font-bold mb-1.5" style={{ color: 'rgba(255,255,255,0.62)' }}>
            {isAr ? 'البيانات محفوظة على الجهاز ده فقط' : 'Data is saved on this device only'}
          </p>
          <div className="flex gap-1.5">
            <button
              onClick={exportBackup}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors hover:bg-white/8"
              style={{ border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.78)' }}
              title={isAr ? 'تنزيل ملف فيه كل البيانات' : 'Download a file with all data'}
            >
              <Download size={11} />
              {isAr ? 'نسخة احتياطية' : 'Back up'}
            </button>
            <button
              onClick={() => fileInput.current?.click()}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors hover:bg-white/8"
              style={{ border: '1px solid rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.78)' }}
              title={isAr ? 'استعادة البيانات من ملف' : 'Restore data from a file'}
            >
              <FolderOpen size={11} />
              {isAr ? 'استعادة' : 'Restore'}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept=".json"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void importBackup(f)
              }}
            />
          </div>
        </div>
      )}

      {/* User strip + logout */}
      {!collapsed && session && (
        <div
          className="px-4 py-3 border-t flex items-center gap-3"
          style={{ borderColor: 'rgba(255,255,255,0.07)' }}
        >
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-white font-black text-xs flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,#6B21A8,#4C1D95)' }}
          >
            {initial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: 'rgba(255,255,255,0.85)' }}>
              {name}
            </p>
            <p className="text-[11px] truncate" style={{ color: 'rgba(255,255,255,0.62)' }}>
              {session.username}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg transition-colors hover:bg-white/8 flex-shrink-0"
            style={{ color: 'rgba(255,255,255,0.62)' }}
            title={t('btn.logout')}
            aria-label={t('btn.logout')}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = '#FCA5A5' }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = 'rgba(255,255,255,0.62)' }}
          >
            <LogOut size={14} />
          </button>
        </div>
      )}
    </>
  )
}

// ── Desktop sidebar ───────────────────────────────────────────────────────

export function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(() => storage.get('sidebar-collapsed', false))
  const { t } = useLanguage()
  useEffect(() => { storage.set('sidebar-collapsed', collapsed) }, [collapsed])

  return (
    <aside
      className={clsx(
        'hidden md:flex flex-col h-screen sticky top-0 flex-shrink-0 transition-all duration-200 overflow-hidden',
        collapsed ? 'w-[72px]' : 'w-[260px]',
      )}
      style={{
        background: '#070F20',
        borderRight: '1px solid rgba(255,255,255,0.07)',
      }}
    >
      <SidebarContent collapsed={collapsed} />

      {/* Collapse toggle */}
      <div className="p-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
        <button
          onClick={() => setCollapsed(c => !c)}
          className={clsx(
            'w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors hover:bg-white/5',
            collapsed && 'justify-center',
          )}
          style={{ color: 'rgba(255,255,255,0.62)' }}
          title={collapsed ? t('btn.expand') : t('btn.collapse')}
          aria-label={collapsed ? t('btn.expand') : t('btn.collapse')}
          aria-expanded={!collapsed}
        >
          {collapsed
            ? <ChevronRight size={15} />
            : <><ChevronLeft size={15} /><span>{t('btn.collapse')}</span></>
          }
        </button>
      </div>
    </aside>
  )
}

// ── Mobile drawer ─────────────────────────────────────────────────────────

export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const { lang } = useLanguage()
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return }
      if (e.key !== 'Tab') return
      const items = [...(ref.current?.querySelectorAll<HTMLElement>('a[href],button') ?? [])]
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first)      { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.() }
  }, [open])
  if (!open) return null
  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-sm"
        onClick={onClose}
        style={{ animation: 'fadeIn 0.15s ease' }}
      />
      <aside
        ref={ref} role="dialog" aria-modal="true" aria-label={lang === 'ar' ? 'القائمة' : 'Menu'}
        className="fixed top-0 left-0 h-full w-[272px] flex flex-col z-50 md:hidden overflow-hidden"
        style={{
          background: '#070F20',
          borderRight: '1px solid rgba(255,255,255,0.07)',
          animation: 'slideInLeft 0.2s ease',
        }}
      >
        <SidebarContent onClose={onClose} />
      </aside>

      <style>{`
        @keyframes fadeIn    { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideInLeft { from { transform: translateX(-100%) } to { transform: translateX(0) } }
      `}</style>
    </>
  )
}
