import { empNameById } from '@/lib/names'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useDataEngine } from '@/hooks/useDataEngine'
import { useRegion } from '@/context/RegionContext'
import { getEmpName } from '@/data/seedData'
import { todayISO, shiftDate } from '@/lib/dates'
import { NAV } from '@/lib/nav'
import { SIX_DAY_BRANCHES } from '@/lib/compFridays'
import type { ScheduleEntry } from '@/types/hr'

const WORKING = new Set(['branch', 'visit', 'swap'])
const AWAY = [
  { type: 'annual', label: 'إجازة سنوية', color: 'var(--good-text)' },
  { type: 'sick',   label: 'إجازة مرضية', color: 'var(--bad-text)' },
  { type: 'off',    label: 'راحة',        color: 'var(--text-secondary)' },
]

const dayLabel = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('ar-EG', opts)

export default function OverviewPage() {
  const { region } = useRegion()
  const { entries, ouChangeAlerts, empMap, BRANCHES } = useDataEngine()
  const today = todayISO()
  const until = shiftDate(today, 7)

  // One cell per employee; the last one wins, as in the schedule grid.
  const todayCells = useMemo(() => {
    const byEmp = new Map<string, ScheduleEntry>()
    for (const e of entries) if (e.date === today) byEmp.set(e.employeeId, e)
    return [...byEmp.values()].filter(e => empMap[e.employeeId])
  }, [entries, today, empMap])

  const working  = todayCells.filter(e => WORKING.has(e.cellType ?? 'branch') && e.branchId)
  const staffOf  = (branchId: string) => working.filter(e => e.branchId === branchId)
  const nameOf   = (id: string) => (empMap[id] ? getEmpName(empMap[id]) : empNameById(id))
  // 6-day branches are closed on Fridays, so having nobody there is normal.
  const isFriday = new Date(today + 'T00:00:00').getDay() === 5
  const closed   = (branchId: string) => isFriday && SIX_DAY_BRANCHES.has(branchId)
  const empty    = BRANCHES.filter(b => !closed(b.id) && staffOf(b.id).length === 0)
  const moves    = ouChangeAlerts.filter(a => a.date >= today && a.date <= until)
  // People with any cell this month: leaves out those who no longer work here.
  const month    = today.slice(0, 7)
  const team     = useMemo(
    () => new Set(entries.filter(e => e.date.startsWith(month)).map(e => e.employeeId)).size,
    [entries, month],
  )
  const missing  = team - todayCells.length
  const lastDay  = useMemo(() => entries.reduce((max, e) => (e.date > max ? e.date : max), ''), [entries])
  const endsSoon = lastDay !== '' && lastDay < until
  const hasToday = todayCells.length > 0

  return (
    <div className="max-w-6xl mx-auto">
      <header className="mb-6">
        <h1 className="text-2xl md:text-3xl font-black text-primary leading-tight">
          {dayLabel(today, { weekday: 'long', day: 'numeric', month: 'long' })}
        </h1>
        <p className="text-base text-secondary mt-1">
          {hasToday
            ? `${working.length} موظف في الفروع اليوم من ${team}، منطقة ${region === 'south' ? 'جنوب' : 'شمال'} المنيا`
            : `الجدول مفيهوش بيانات لليوم ده في منطقة ${region === 'south' ? 'جنوب' : 'شمال'} المنيا`}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <section aria-labelledby="roster" className="min-w-0">
          <h2 id="roster" className="text-base font-bold text-primary mb-3">مين فين النهارده</h2>
          {hasToday ? (
            <ul className="card overflow-hidden divide-y divide-[var(--border)]">
              {BRANCHES.map(b => {
                const staff = staffOf(b.id)
                return (
                  <li key={b.id} className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 px-4 py-3">
                    <div className="flex items-center gap-2 sm:w-40 flex-shrink-0 sm:pt-1">
                      <span aria-hidden className="w-1.5 h-6 rounded-sm" style={{ background: `var(--${b.id}, var(--we-text))` }} />
                      <span className="font-bold text-sm text-primary flex-1">{b.storeNameAr || b.storeName}</span>
                      <span className="num text-sm font-bold text-secondary">{staff.length}</span>
                    </div>
                    {staff.length === 0 && closed(b.id)
                      ? <p className="text-sm text-secondary sm:pt-1">الفرع مقفول يوم الجمعة</p>
                      : staff.length === 0
                      ? <p className="text-sm font-semibold sm:pt-1" style={{ color: 'var(--warn-text)' }}>مفيش حد مسجل</p>
                      : (
                        <ul className="flex flex-wrap gap-2">
                          {staff.map(e => (
                            <li key={e.id} className="text-sm px-2.5 py-1 rounded-lg text-primary" style={{ background: 'var(--bg-elevated)' }}>
                              {nameOf(e.employeeId)}
                              {e.cellType === 'visit' && <span className="text-secondary"> (زيارة)</span>}
                              {e.cellType === 'swap' && <span className="text-secondary"> (تبديل)</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="card p-8 text-center">
              <p className="text-sm text-secondary mb-4">استورد الجدول أو اعمل واحد جديد عشان تشوف التوزيع هنا.</p>
              <Link to="/schedule" className="inline-block px-4 py-2.5 rounded-xl text-sm font-bold text-white" style={{ background: '#6B21A8' }}>افتح الجدول</Link>
            </div>
          )}
        </section>

        <div className="flex flex-col gap-6 min-w-0">
          <section aria-labelledby="alerts">
            <h2 id="alerts" className="text-base font-bold text-primary mb-3">محتاج متابعة</h2>
            <div className="card p-4 flex flex-col gap-3 text-sm">
              {endsSoon && (
                <p className="flex gap-2 text-primary">
                  <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--warn-text)' }} aria-hidden />
                  <span>
                    آخر يوم في الجدول {dayLabel(lastDay, { weekday: 'long', day: 'numeric', month: 'long' })}.{' '}
                    {/* The smart generator covers the south only. */}
                    <Link to={region === 'south' ? '/ai-schedule' : '/schedule'} className="font-bold underline underline-offset-4" style={{ color: 'var(--we-text)' }}>
                      {region === 'south' ? 'اعمل الجدول الجاي' : 'استورد الجدول الجاي'}
                    </Link>
                  </span>
                </p>
              )}
              {hasToday && empty.length > 0 && (
                <p className="flex gap-2 text-primary">
                  <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--warn-text)' }} aria-hidden />
                  <span>فروع من غير موظفين النهارده: {empty.map(b => b.storeNameAr || b.storeName).join('، ')}</span>
                </p>
              )}
              {moves.length > 0 && (
                <div>
                  <p className="font-bold text-primary mb-2">تغيير OU خلال 7 أيام ({moves.length})</p>
                  <ul className="flex flex-col gap-2">
                    {moves.slice(0, 5).map(m => (
                      <li key={`${m.employeeId}${m.date}${m.toBranchId}`} className="text-secondary leading-relaxed">
                        <span className="font-semibold text-primary">{m.employeeName}</span>{' '}
                        من {m.fromBranch} إلى {m.toBranch}، {dayLabel(m.date, { weekday: 'long', day: 'numeric', month: 'numeric' })}
                      </li>
                    ))}
                  </ul>
                  <Link to="/schedule" className="inline-block py-2 mt-1 font-bold underline underline-offset-4" style={{ color: 'var(--we-text)' }}>
                    {moves.length > 5 ? `شوف الـ ${moves.length} كلهم في الجدول` : 'افتح الجدول'}
                  </Link>
                </div>
              )}
              {!endsSoon && !(hasToday && empty.length > 0) && moves.length === 0 && (
                <p className="flex gap-2 text-secondary">
                  <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--good-text)' }} aria-hidden />
                  مفيش حاجة محتاجة متابعة دلوقتي.
                </p>
              )}
            </div>
          </section>

          {hasToday && (
            <section aria-labelledby="away">
              <h2 id="away" className="text-base font-bold text-primary mb-3">مش موجودين النهارده</h2>
              <dl className="card p-4 flex flex-col gap-3 text-sm">
                {AWAY.map(({ type, label, color }) => {
                  const list = todayCells.filter(e => e.cellType === type)
                  return (
                    <div key={type}>
                      <dt className="font-bold" style={{ color }}>{label} <span className="num">({list.length})</span></dt>
                      <dd className="text-secondary mt-0.5 leading-relaxed">{list.map(e => nameOf(e.employeeId)).join('، ') || 'مفيش'}</dd>
                    </div>
                  )
                })}
                {missing > 0 && <p className="text-secondary pt-3 border-t border-theme">{missing} موظف خانتهم فاضية النهارده (راحة).</p>}
              </dl>
            </section>
          )}
        </div>
      </div>

      <nav aria-labelledby="pages" className="mt-8">
        <h2 id="pages" className="text-base font-bold text-primary mb-3">باقي الصفحات</h2>
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {NAV.filter(n => n.path !== '/overview').map(({ path, icon: Icon, ar }) => (
            <li key={path}>
              <Link to={path} className="flex items-center gap-2.5 px-3 py-3 rounded-lg text-sm font-semibold text-primary hover:bg-elevated transition-colors"
                style={{ border: '1px solid var(--border)' }}>
                <Icon size={17} style={{ color: 'var(--we-text)' }} aria-hidden /> {ar}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
