import { Menu, Sun, Moon, Calendar, LogOut } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTheme }    from '@/context/ThemeContext'
import { useAuth }     from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { useRegion }   from '@/context/RegionContext'
import { NAV }         from '@/lib/nav'

// ── Page titles ───────────────────────────────────────────────────────────

// ── Role label (Arabic) ───────────────────────────────────────────────────

const ROLE_AR: Record<string, string> = {
  Senior:     'Senior دعم فني',
  Super:      'سوبر دعم فني',
  Supervisor: 'مشرف الدعم الفني',
  Admin:      'مدير النظام',
}
const ROLE_EN: Record<string, string> = {
  Senior:     'Technical Support Senior',
  Super:      'Super Technical Support',
  Supervisor: 'Technical Support Supervisor',
  Admin:      'System Admin',
}

function monthLabel(isAr: boolean) {
  return new Date().toLocaleString(isAr ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' })
}

// ── TopBar ────────────────────────────────────────────────────────────────

export default function TopBar({ onMenuClick }: { onMenuClick: () => void }) {
  const { pathname }           = useLocation()
  const navigate               = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { session, logout }    = useAuth()
  const { lang, toggleLang, dir } = useLanguage()

  const { region, setRegion } = useRegion()

  const isAr    = lang === 'ar'
  const ROLE_LB = isAr ? ROLE_AR   : ROLE_EN

  const title   = NAV.find(n => n.path === pathname)?.[lang] ?? 'WE Support'
  const name    = session?.name    ?? ''
  const roleStr = ROLE_LB[session?.role ?? ''] ?? ''
  const initial = name.trim().charAt(0).toUpperCase()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header
      className="h-14 flex items-center gap-2 px-3 md:px-4 sticky top-0 z-30 flex-shrink-0"
      style={{
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border)',
        direction: dir,
      }}
    >
      {/* Mobile hamburger — hidden since bottom nav exists, but kept for drawer access on tablet */}
      <button
        onClick={onMenuClick}
        className="md:hidden p-2 rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors flex-shrink-0"
        aria-label={isAr ? 'القائمة' : 'Menu'}
      >
        <Menu size={19} />
      </button>

      {/* Page title */}
      <p className="text-sm font-bold text-primary truncate flex-1 md:flex-none">{title}</p>

      <div className="hidden md:block flex-1" />

      {/* Current month pill — desktop only */}
      <div
        className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
        style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
      >
        <Calendar size={12} className="text-tertiary" />
        <span>{monthLabel(isAr)}</span>
      </div>

      {/* Region toggle — always visible, compact on mobile */}
      <div
        className="flex items-center rounded-xl overflow-hidden text-xs font-black border flex-shrink-0"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-elevated)' }}
        role="group" aria-label={isAr ? 'المنطقة' : 'Region'}
      >
        <button
          onClick={() => setRegion('south')} aria-pressed={region === 'south'}
          className="px-2.5 py-1.5 transition-colors"
          style={{
            background: region === 'south' ? 'linear-gradient(135deg,#6B21A8,#4C1D95)' : 'transparent',
            color: region === 'south' ? '#fff' : 'var(--text-secondary)',
          }}
        >{isAr ? 'جنوب' : 'South'}</button>
        <button
          onClick={() => setRegion('north')} aria-pressed={region === 'north'}
          className="px-2.5 py-1.5 transition-colors"
          style={{
            background: region === 'north' ? 'linear-gradient(135deg,#0e7490,#155e75)' : 'transparent',
            color: region === 'north' ? '#fff' : 'var(--text-secondary)',
          }}
        >{isAr ? 'شمال' : 'North'}</button>
      </div>

      {/* Language toggle — desktop */}
      <button
        onClick={toggleLang}
        className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-black transition-colors hover:bg-elevated"
        style={{ color: 'var(--text-secondary)', letterSpacing: '0.03em' }}
        aria-label={isAr ? 'Switch to English' : 'التبديل للعربية'} title={isAr ? 'Switch to English' : 'التبديل للعربية'}
      >
        <span style={{ color: isAr ? 'var(--text-tertiary)' : 'var(--we-text)' }}>EN</span>
        <span className="mx-0.5 text-tertiary">|</span>
        <span style={{ color: isAr ? 'var(--we-text)' : 'var(--text-tertiary)' }}>ع</span>
      </button>

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        className="p-2 rounded-lg text-secondary hover:text-primary hover:bg-elevated transition-colors flex-shrink-0"
        aria-label={theme === 'dark' ? (isAr ? 'الوضع الفاتح' : 'Light mode') : (isAr ? 'الوضع الداكن' : 'Dark mode')}
        title={theme === 'dark' ? (isAr ? 'الوضع الفاتح' : 'Light mode') : (isAr ? 'الوضع الداكن' : 'Dark mode')}
      >
        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </button>

      {/* Divider — desktop */}
      <div className="hidden sm:block w-px h-5 flex-shrink-0" style={{ background: 'var(--border-strong)' }} />

      {/* User info */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div className="hidden sm:block text-right leading-tight">
          <p className="text-xs font-bold text-primary">{name}</p>
          {roleStr && <p className="text-[11px] text-tertiary">{roleStr}</p>}
        </div>

        {/* Avatar */}
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-white font-black text-sm flex-shrink-0 cursor-default select-none"
          style={{ background: 'linear-gradient(135deg,#6B21A8,#4C1D95)' }}
          title={name}
        >
          {initial}
        </div>

        {/* Logout — desktop only */}
        <button
          onClick={handleLogout}
          className="hidden sm:flex p-2 rounded-lg text-secondary hover:text-red-500 hover:bg-elevated transition-colors"
          aria-label={isAr ? 'تسجيل الخروج' : 'Log out'} title={isAr ? 'تسجيل الخروج' : 'Log out'}
        >
          <LogOut size={15} />
        </button>
      </div>
    </header>
  )
}
