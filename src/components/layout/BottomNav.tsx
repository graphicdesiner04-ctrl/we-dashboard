import { NavLink } from 'react-router-dom'
import { MoreHorizontal } from 'lucide-react'
import { NAV } from '@/lib/nav'
import { useLanguage } from '@/context/LanguageContext'

const PATHS = ['/overview', '/schedule', '/permissions', '/employees']
const IDLE  = 'rgba(255,255,255,0.68)'

export function BottomNav({ onMoreClick }: { onMoreClick: () => void }) {
  const { lang, dir } = useLanguage()
  const cls = 'flex-1 min-w-0 flex flex-col items-center justify-center gap-1 h-full text-[11px]'
  return (
    <nav
      aria-label={lang === 'ar' ? 'التنقل السريع' : 'Quick navigation'}
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden flex items-center"
      style={{
        direction: dir,
        background: '#070F20',
        borderTop: '1px solid rgba(255,255,255,0.12)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        height: 'calc(60px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {PATHS.map(p => NAV.find(n => n.path === p)!).map(({ path, icon: Icon, ar, en }) => (
        <NavLink key={path} to={path} className={cls}
          style={({ isActive }) => ({ color: isActive ? '#D8B4FE' : IDLE, fontWeight: isActive ? 800 : 500 })}>
          <Icon size={19} strokeWidth={1.9} aria-hidden />
          <span className="truncate max-w-full px-1">{lang === 'ar' ? ar : en}</span>
        </NavLink>
      ))}
      <button onClick={onMoreClick} className={cls} style={{ color: IDLE, fontWeight: 500 }}>
        <MoreHorizontal size={19} strokeWidth={1.9} aria-hidden />
        <span>{lang === 'ar' ? 'المزيد' : 'More'}</span>
      </button>
    </nav>
  )
}
