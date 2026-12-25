import { todayISO } from '@/lib/dates'
import { hasLeft } from '@/lib/roster'
import { useState, useMemo } from 'react'
import { Calendar, Search, Pencil, Trash2, ChevronDown, ChevronUp, HardDrive, CalendarDays } from 'lucide-react'
import AnnualLeaveKPICards from '@/components/hr/AnnualLeaveKPICards'
import AnnualLeaveForm     from '@/components/hr/AnnualLeaveForm'
import { useAnnualLeave }  from '@/hooks/useAnnualLeave'
import { useSchedule }     from '@/hooks/useSchedule'
import { useRegion }       from '@/context/RegionContext'
import { useAuth }         from '@/context/AuthContext'
import { filterByViewRole } from '@/lib/roleFilter'
import { getLeaves }       from '@/core/dataEngine'
import { getEmpName }      from '@/data/seedData'
import { ANNUAL_LEAVE_DAYS } from '@/types/hr'
import type { AnnualLeaveRecord, AnnualLeaveSummary, Branch } from '@/types/hr'
import type { AnnualLeaveInput } from '@/hooks/useAnnualLeave'

const WE = '#6B21A8'

function fmtDate(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ── Progress bar ──────────────────────────────────────────────────────────

function ProgressBar({ used, limit }: { used: number; limit: number }) {
  const pct  = Math.min(100, (used / limit) * 100)
  const over = used > limit
  return (
    <div className="w-full rounded-full overflow-hidden flex-1" style={{ height: 5, background: 'var(--bg-elevated)' }}>
      <div
        style={{
          width: `${pct}%`, height: '100%',
          background: over ? '#DC2626' : WE,
          borderRadius: 9999, transition: 'width 0.3s',
        }}
      />
    </div>
  )
}

// ── Employee leave card ───────────────────────────────────────────────────

function EmployeeCard({
  summary, records, branches, onEdit, onDelete,
}: {
  summary:  AnnualLeaveSummary
  records:  AnnualLeaveRecord[]
  branches: Branch[]
  onEdit:   (r: AnnualLeaveRecord) => void
  onDelete: (id: string) => void
}) {
  const [open, setOpen] = useState(records.length > 0)
  const { employee, totalDaysUsed, isOverLimit } = summary
  const branchMap = useMemo(() => Object.fromEntries(branches.map(b => [b.id, b])), [branches])
  const initial   = getEmpName(employee).charAt(0)

  return (
    <div className="card overflow-hidden">
      {/* Header row */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-3 flex items-center gap-3 text-right hover:bg-white/[0.02] transition-colors"
      >
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-black flex-shrink-0"
          style={{ background: 'linear-gradient(135deg,#6B21A8,#4C1D95)' }}
        >
          {initial}
        </div>

        <div className="flex-1 min-w-0 text-right">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-bold text-primary text-sm">{getEmpName(employee)}</span>
            {isOverLimit && (
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: '#DC262615', color: 'var(--bad-text)' }}>
                تجاوز الحد
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <ProgressBar used={totalDaysUsed} limit={ANNUAL_LEAVE_DAYS} />
            <span className="text-xs font-black num flex-shrink-0"
              style={{ color: isOverLimit ? 'var(--bad-text)' : 'var(--we-text)' }}>
              {totalDaysUsed}/{ANNUAL_LEAVE_DAYS}d
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 mr-1">
          {records.length > 0 && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: `${WE}18`, color: 'var(--we-text)' }}>
              {records.length}
            </span>
          )}
          {open
            ? <ChevronUp  size={14} className="text-tertiary" />
            : <ChevronDown size={14} className="text-tertiary" />
          }
        </div>
      </button>

      {/* Records list */}
      {open && (
        <div className="border-t" style={{ borderColor: 'var(--border)' }}>
          {records.length === 0 ? (
            <p className="px-4 py-3 text-xs text-tertiary text-center">لا توجد إجازات هذه السنة</p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {records.map(rec => {
                const branch = branchMap[rec.branchId]
                return (
                  <div key={rec.id} className="px-4 py-3 flex items-start gap-3">
                    <div className="flex-1 min-w-0 text-right">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mb-0.5">
                        <span className="text-xs font-bold text-primary num">{fmtDate(rec.date)}</span>
                        <span className="text-[11px] font-black num" style={{ color: 'var(--we-text)' }}>
                          {rec.days} {rec.days === 1 ? 'يوم' : 'أيام'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {branch && (
                          <span className="text-[11px] text-tertiary">
                            {branch.storeNameAr || branch.storeName}
                          </span>
                        )}
                        {rec.note && (
                          <span className="text-[11px] text-tertiary truncate max-w-[180px]" title={rec.note}>
                            {rec.note}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-0.5 flex-shrink-0 mt-0.5">
                      <button onClick={() => onEdit(rec)}
                        className="p-1.5 rounded-lg text-tertiary hover:text-purple-400 hover:bg-purple-500/10 transition-colors"
                        title="تعديل">
                        <Pencil size={12} />
                      </button>
                      <button onClick={() => onDelete(rec.id)}
                        className="p-1.5 rounded-lg text-tertiary hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="حذف">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Schedule leave card (derived from schedule) ───────────────────────────

function ScheduleLeaveCard({
  employeeName, dates, total,
}: {
  employeeId: string; employeeName: string; dates: string[]; total: number
}) {
  const [open, setOpen] = useState(false)
  const initial = employeeName.charAt(0) || '?'
  const over    = total > ANNUAL_LEAVE_DAYS

  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-3 flex items-center gap-3 text-right hover:bg-white/[0.02] transition-colors"
      >
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-black flex-shrink-0"
          style={{ background: 'linear-gradient(135deg,#6B21A8,#4C1D95)' }}>
          {initial}
        </div>
        <div className="flex-1 min-w-0 text-right">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="font-bold text-primary text-sm">{employeeName}</span>
            {over && (
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: '#DC262615', color: 'var(--bad-text)' }}>تجاوز الحد</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <ProgressBar used={total} limit={ANNUAL_LEAVE_DAYS} />
            <span className="text-xs font-black num flex-shrink-0"
              style={{ color: over ? 'var(--bad-text)' : 'var(--we-text)' }}>
              {total}/{ANNUAL_LEAVE_DAYS}d
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 mr-1">
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: `${WE}18`, color: 'var(--we-text)' }}>{total}</span>
          {open ? <ChevronUp size={14} className="text-tertiary" /> : <ChevronDown size={14} className="text-tertiary" />}
        </div>
      </button>
      {open && (
        <div className="border-t divide-y" style={{ borderColor: 'var(--border)' }}>
          {dates.map(d => (
            <div key={d} className="px-4 py-2 flex items-center gap-3">
              <CalendarDays size={12} style={{ color: 'var(--we-text)' }} className="flex-shrink-0" />
              <span className="text-xs font-semibold text-primary num">{fmtDate(d)}</span>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full mr-auto"
                style={{ background: `${WE}12`, color: 'var(--we-text)' }}>سنوي · جدول</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function AnnualLeavePage() {
  const {
    employees, branches, records, currentYearRecords,
    summaries, kpi, addRecord, updateRecord, deleteRecord, resetRecords,
  } = useAnnualLeave()

  const { session } = useAuth()
  const visEmps            = useMemo(() => filterByViewRole(employees, session?.role), [employees, session?.role])
  const visIds             = useMemo(() => new Set(visEmps.map(e => e.id)), [visEmps])
  const visRecords         = useMemo(() => records.filter(r => visIds.has(r.employeeId)), [records, visIds])
  const visCurrentYearRecs = useMemo(() => currentYearRecords.filter(r => visIds.has(r.employeeId)), [currentYearRecords, visIds])
  const visSummaries       = useMemo(() => summaries.filter(s => visIds.has(s.employee.id) && (s.recordsCount > 0 || !hasLeft(s.employee))), [summaries, visIds])
  const visKpi             = useMemo(() => {
    const totalUsed = Math.round(visSummaries.reduce((s, e) => s + e.totalDaysUsed, 0) * 100) / 100
    return {
      ...kpi,
      totalEmployees: visEmps.filter(e => !hasLeft(e)).length,
      totalDaysUsed:  totalUsed,
      totalRemainingDays: Math.round(visSummaries.filter(s => !hasLeft(s.employee)).reduce((s, e) => s + e.remainingDays, 0) * 100) / 100,
      employeesOverLimit: visSummaries.filter(s => s.isOverLimit).length,
    }
  }, [visSummaries, visEmps, kpi])

  // Schedule-sourced annual leaves (single source of truth — region-aware)
  const { region } = useRegion()
  const { entries } = useSchedule(region)
  const scheduleLeaves = useMemo(
    // The balance is per year, so other years in the schedule must not count.
    () => getLeaves('annual', entries.filter(e => e.date.startsWith(todayISO().slice(0, 4))), visEmps),
    [entries, visEmps],
  )

  // Group schedule leaves by employee
  const scheduleByEmployee = useMemo(() => {
    const map = new Map<string, { name: string; dates: string[] }>()
    for (const lv of scheduleLeaves) {
      const existing = map.get(lv.employeeId) ?? { name: lv.employeeName, dates: [] }
      if (!existing.dates.includes(lv.date)) existing.dates.push(lv.date)
      map.set(lv.employeeId, existing)
    }
    return [...map.entries()]
      .map(([id, v]) => ({ employeeId: id, employeeName: v.name, dates: v.dates.sort(), total: v.dates.length }))
      .sort((a, b) => b.total - a.total)
  }, [scheduleLeaves])

  // Active tab: 'schedule' = from dataEngine | 'manual' = legacy manual records
  const [activeTab, setActiveTab] = useState<'schedule' | 'manual'>('schedule')
  const [scheduleSearch, setScheduleSearch] = useState('')

  const filteredSchedule = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase()
    if (!q) return scheduleByEmployee
    return scheduleByEmployee.filter(e => e.employeeName.toLowerCase().includes(q))
  }, [scheduleByEmployee, scheduleSearch])

  const [editing, setEditing] = useState<AnnualLeaveRecord | null>(null)
  const [search,  setSearch]  = useState('')

  function handleSubmit(data: AnnualLeaveInput) {
    if (editing) { updateRecord(editing.id, data); setEditing(null) }
    else          addRecord(data)
  }

  function handleEdit(rec: AnnualLeaveRecord) {
    setEditing(rec)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleDelete(id: string) {
    if (window.confirm('هل تريد حذف هذا السجل؟')) deleteRecord(id)
  }

  function handleReset() {
    if (window.confirm('هيتم حذف كل سجلات الإجازة السنوية لكل موظفي المنطقة الحالية (' + records.length + ' سجل)، ومش هتقدر ترجعها. تكمل؟')) {
      resetRecords(); setEditing(null)
    }
  }

  const year = new Date().getFullYear()

  // Per-employee records map (current year only, visible employees only)
  const empRecords = useMemo(() => {
    const map: Record<string, AnnualLeaveRecord[]> = {}
    for (const emp of visEmps) {
      map[emp.id] = visCurrentYearRecs.filter(r => r.employeeId === emp.id)
    }
    return map
  }, [visEmps, visCurrentYearRecs])

  // Filter + sort
  const sorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q
      ? visSummaries.filter(s => getEmpName(s.employee).toLowerCase().includes(q))
      : visSummaries
    return [...filtered].sort((a, b) => {
      const ar = empRecords[a.employee.id]?.length ?? 0
      const br = empRecords[b.employee.id]?.length ?? 0
      return br - ar
    })
  }, [visSummaries, search, empRecords])

  return (
    <div style={{ direction: 'rtl' }}>
      {/* Page header */}
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(107,33,168,0.14)' }}>
              <Calendar size={16} color={'var(--we-text)'} strokeWidth={2} />
            </div>
            <h1 className="text-xl font-black text-primary">الإجازة السنوية</h1>
          </div>
          <p className="text-sm text-secondary">إدارة وتتبع أيام الإجازة السنوية · سنة {year}</p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white flex-shrink-0"
          style={{ background: `linear-gradient(135deg,${WE},#4C1D95)` }}>
          <Calendar size={12} />
          <span>الحد: 21 يوم / سنة</span>
        </div>
      </div>

      {/* Tabs: schedule (primary) vs manual */}
      <div className="flex items-center gap-1 mb-5 p-1 rounded-xl w-fit"
        style={{ background: 'var(--bg-elevated)' }}>
        <button onClick={() => setActiveTab('schedule')}
          className="px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-1.5"
          style={activeTab === 'schedule' ? { background: WE, color: '#fff' } : { color: 'var(--text-secondary)' }}>
          <CalendarDays size={13} />
          من الجدول
          <span className="text-[11px] font-black px-1.5 py-0.5 rounded-full"
            style={activeTab === 'schedule'
              ? { background: 'rgba(255,255,255,0.25)' }
              : { background: `${WE}20`, color: 'var(--we-text)' }}>
            {scheduleLeaves.length}
          </span>
        </button>
        <button onClick={() => setActiveTab('manual')}
          className="px-4 py-2 rounded-xl text-sm font-bold transition-all"
          style={activeTab === 'manual' ? { background: WE, color: '#fff' } : { color: 'var(--text-secondary)' }}>
          سجلات يدوية
          <span className="text-[11px] font-black px-1.5 py-0.5 rounded-full mr-1.5"
            style={activeTab === 'manual'
              ? { background: 'rgba(255,255,255,0.25)' }
              : { background: `${WE}20`, color: 'var(--we-text)' }}>
            {visRecords.length}
          </span>
        </button>
      </div>

      {/* ── SCHEDULE TAB (primary — getLeaves('annual') from dataEngine) ── */}
      {activeTab === 'schedule' && (
        <>
          {/* KPI from schedule */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
            <div className="card p-4">
              <p className="text-xs text-secondary mb-1">أيام إجازة في الجدول</p>
              <p className="text-2xl font-black num" style={{ color: 'var(--we-text)' }}>{scheduleLeaves.length}</p>
              <p className="text-xs text-tertiary mt-0.5">إجمالي أيام سنوي</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-secondary mb-1">موظفون أخذوا إجازة</p>
              <p className="text-2xl font-black num" style={{ color: 'var(--we-text)' }}>{scheduleByEmployee.length}</p>
              <p className="text-xs text-tertiary mt-0.5">من الجدول</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-secondary mb-1">تجاوزوا الحد</p>
              <p className="text-2xl font-black num" style={{ color: 'var(--bad-text)' }}>
                {scheduleByEmployee.filter(e => e.total > ANNUAL_LEAVE_DAYS).length}
              </p>
              <p className="text-xs text-tertiary mt-0.5">أكثر من {ANNUAL_LEAVE_DAYS} يوم</p>
            </div>
            <div className="card p-4">
              <p className="text-xs text-secondary mb-1">متوسط الأيام</p>
              <p className="text-2xl font-black num" style={{ color: 'var(--we-text)' }}>
                {scheduleByEmployee.length
                  ? (scheduleLeaves.length / scheduleByEmployee.length).toFixed(1)
                  : '0'}
              </p>
              <p className="text-xs text-tertiary mt-0.5">يوم / موظف</p>
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-4">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 text-tertiary pointer-events-none"
              style={{ right: '0.75rem' }} />
            <input aria-label="بحث عن موظف" value={scheduleSearch} onChange={e => setScheduleSearch(e.target.value)}
              placeholder="بحث عن موظف..." className="we-input pr-9 w-full" />
          </div>

          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-primary">الموظفون · من الجدول</h2>
            <span className="text-xs text-tertiary">{filteredSchedule.length} موظف</span>
          </div>

          {filteredSchedule.length === 0 ? (
            <div className="card p-12 text-center text-tertiary text-sm">
              لا توجد إجازات سنوية في الجدول
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {filteredSchedule.map(e => (
                <ScheduleLeaveCard key={e.employeeId} {...e} />
              ))}
            </div>
          )}
        </>
      )}

      {/* ── MANUAL TAB (legacy manual records) ── */}
      {activeTab === 'manual' && (
        <>
          <AnnualLeaveKPICards kpi={visKpi} />
          <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5">
            <div className="flex flex-col gap-4 lg:self-start lg:sticky lg:top-[72px]">
              <AnnualLeaveForm
                employees={visEmps} branches={branches} summaries={visSummaries}
                editingRecord={editing} onSubmit={handleSubmit}
                onCancelEdit={() => setEditing(null)} onEmployeeSelect={() => {}}
              />
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-tertiary)' }}>
                <HardDrive size={12} style={{ color: 'var(--we-text)', opacity: 0.7 }} />
                <span>يتم الحفظ تلقائياً على هذا الجهاز</span>
              </div>
              <div className="card p-3 flex flex-col gap-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-tertiary mb-1">إعادة التعيين</p>
                <button onClick={handleReset} disabled={records.length === 0}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors hover:bg-red-500/10 disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ color: 'var(--bad-text)' }}>
                  <Trash2 size={13} /><span>حذف سجلات الإجازة</span>
                </button>
              </div>
            </div>
            <div className="min-w-0">
              <div className="relative mb-4">
                <Search size={14} className="absolute top-1/2 -translate-y-1/2 text-tertiary pointer-events-none"
                  style={{ right: '0.75rem' }} />
                <input aria-label="بحث عن موظف" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="بحث عن موظف..." className="we-input pr-9 w-full" />
              </div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-primary">الموظفون · سنة {year}</h2>
                <span className="text-xs text-tertiary">{sorted.length} موظف</span>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                {sorted.map(summary => (
                  <EmployeeCard
                    key={summary.employee.id}
                    summary={summary}
                    records={empRecords[summary.employee.id] ?? []}
                    branches={branches}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
