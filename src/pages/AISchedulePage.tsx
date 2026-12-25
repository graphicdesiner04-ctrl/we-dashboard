import { branchNameById } from '@/lib/names'
import { hasLeft } from '@/lib/roster'
import { useRegion } from '@/context/RegionContext'
import { toISODate } from '@/lib/dates'
import { useState, useMemo, useCallback } from 'react'
import {
  Sparkles, Play, CheckCircle, AlertTriangle, Trash2,
  Plus, ChevronDown, ChevronUp, CalendarDays, Users,
  Info, Wand2, Shuffle, Download, Eye, BarChart2, UserX,
} from 'lucide-react'
import { useSchedule } from '@/hooks/useSchedule'
import { storage } from '@/lib/storage'
import {
  generateAISchedule, classifyEmp, inferShift,
  GEO_ORDER, SENIOR_MALLAWY, ALL_SENIORS_MINYA,
  DEFAULT_HOME_BRANCHES, autoAssignVacations, calcWeekOffset,
  MAX_GEO_BY_HOME, addDays,
} from '@/lib/scheduleAI'
import type {
  EmployeeAIConfig, VacationWeek, AIConfig, AIResult, AIWarning, ShiftType,
} from '@/lib/scheduleAI'
import type { Employee } from '@/types/hr'
import type { ScheduleInput } from '@/hooks/useSchedule'

// ── Storage keys ──────────────────────────────────────────────────────────────
const KEY_EMPCFG        = 'ai-schedule-emp-configs'
const KEY_VACATIONS     = 'ai-schedule-vacations'
const KEY_VISITS        = 'ai-schedule-visit-counts'
const KEY_INACTIVE      = 'ai-schedule-inactive'
const KEY_VISIT_MODE    = 'ai-schedule-visit-mode'
const KEY_MANUAL_VISITS = 'ai-schedule-manual-visits'
// سياق الجدول السابق — للاستمرارية التلقائية
const KEY_PREV_END_DATE  = 'ai-schedule-prev-end-date'   // آخر سبت من الجدول المطبَّق
const KEY_PREV_VISIT_EMP = 'ai-schedule-prev-visit-emp'  // موظف فيزيت آخر أسبوع
const KEY_PREV_VAC_EMPS  = 'ai-schedule-prev-vac-emps'   // كل موظفي الإجازة من الدورة

// ── Helpers ───────────────────────────────────────────────────────────────────

function nextSunday(): string {
  const d = new Date()
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7))
  return toISODate(d)
}

/** إذا طُبِّق جدول سابق وكان يصل مباشرةً لتاريخ اليوم، يُعيد الأحد التالي له */
function smartStartDate(): string {
  try {
    const prevEnd = localStorage.getItem('we-ts-ai-schedule-prev-end-date')?.replace(/"/g, '')
    if (prevEnd) {
      const d = new Date(prevEnd + 'T00:00:00')
      d.setDate(d.getDate() + 1) // الأحد التالي مباشرةً بعد آخر سبت
      if (d.getDay() === 0) return toISODate(d)
    }
  } catch { /* ignore */ }
  return nextSunday()
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ar-EG', {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
  })
}

function getEmpDisplay(emp: Employee): string {
  return emp.name || emp.nameEn || emp.domainName || emp.user
}

function uid(): string {
  return `vac-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
}

const BR_NAME: Record<string, string> = {
  'br-01': 'ملوي', 'br-02': 'دير مواس', 'br-03': 'دلجا',
  'br-04': 'أبوقرقاص', 'br-05': 'المنيا', 'br-06': 'المنيا الجديدة',
  'br-07': 'بني أحمد', 'br-08': 'صفط الخمار',
}

const BRANCH_OPTIONS = GEO_ORDER.map(id => ({ id, name: BR_NAME[id] ?? branchNameById(id) }))

/** الفروع المسموح جغرافياً للموظف بناءً على فرعه الأصلي */
function getAllowedBranches(homeId: string): string[] {
  const homePos = GEO_ORDER.indexOf(homeId)
  const maxDist = MAX_GEO_BY_HOME[homeId] ?? 2
  return GEO_ORDER.filter((_, i) => Math.abs(i - homePos) <= maxDist)
}

// ── Badge ─────────────────────────────────────────────────────────────────────

function Badge({ type }: { type: 'WE' | 'IBS' }) {
  return (
    <span
      className="text-[11px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
      style={{
        background: type === 'WE' ? 'rgba(107,33,168,0.25)' : 'rgba(234,179,8,0.18)',
        color:      type === 'WE' ? 'var(--we-text)' : 'var(--warn-text)',
        border:     `1px solid ${type === 'WE' ? 'rgba(192,132,252,0.3)' : 'rgba(252,211,77,0.3)'}`,
      }}
    >
      {type}
    </span>
  )
}

// ── SectionCard ───────────────────────────────────────────────────────────────

function SectionCard({
  title, icon: Icon, children, defaultOpen = true,
  extra,
}: {
  title: string
  icon: React.ElementType
  children: React.ReactNode
  defaultOpen?: boolean
  extra?: React.ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div
      className="rounded-2xl border mb-4"
      style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
    >
      <div className="flex items-center justify-between px-5 py-4">
        <button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-2.5 flex-1 text-right"
        >
          <Icon size={17} color="var(--we-text)" />
          <span className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>{title}</span>
          <span className="mr-auto">
            {open
              ? <ChevronUp size={14} color="var(--text-secondary)" />
              : <ChevronDown size={14} color="var(--text-secondary)" />}
          </span>
        </button>
        {extra && <div className="mr-3">{extra}</div>}
      </div>
      {open && <div className="px-5 pb-5">{children}</div>}
    </div>
  )
}

// ── Stat chip ─────────────────────────────────────────────────────────────────

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center px-3">
      <p className="text-2xl font-black" style={{ color }}>{value}</p>
      <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>{label}</p>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function AISchedulePage() {
  const { region } = useRegion()
  const { employees: allEmp, branches, addEntries: _addEntries, overwriteEntries } = useSchedule('south')

  // Eligible: Agents + Seniors (not Supervisor), south only
  const eligible = useMemo(() =>
    allEmp.filter(e =>
      !hasLeft(e) &&
      e.role !== 'Supervisor' &&
      (e.region ?? 'south') === 'south' &&
      (e.role === 'Agent' || e.role === 'Senior'),
    ), [allEmp])

  const agentList = useMemo(() => eligible.filter(e => e.role === 'Agent'), [eligible])

  // ── Persisted emp configs ──────────────────────────────────────────────────
  const [empConfigs, setEmpConfigs] = useState<EmployeeAIConfig[]>(() => {
    const saved    = storage.get<EmployeeAIConfig[]>(KEY_EMPCFG, [])
    const savedMap = new Map(saved.map(c => [c.employeeId, c]))
    return eligible.map(emp => {
      const existing = savedMap.get(emp.id)
      // دعم التوافق مع الإصدار القديم (cycleOffset) وإعادة بناء shift
      const shift: ShiftType =
        existing && 'shift' in existing && (existing.shift === 'A' || existing.shift === 'B')
          ? existing.shift as ShiftType
          : inferShift(emp.id)
      return {
        employeeId:   emp.id,
        homeBranchId: existing?.homeBranchId ?? DEFAULT_HOME_BRANCHES[emp.id] ?? emp.branchId ?? 'br-05',
        shift,
      }
    })
  })

  // ── Persisted vacations ────────────────────────────────────────────────────
  const [vacations, setVacations] = useState<VacationWeek[]>(() =>
    storage.get<VacationWeek[]>(KEY_VACATIONS, []),
  )

  // ── Persisted visit counts ─────────────────────────────────────────────────
  const [visitCounts, setVisitCounts] = useState<Record<string, number>>(() =>
    storage.get<Record<string, number>>(KEY_VISITS, {}),
  )

  // ── Inactive employees (منقولون / موقفون) ──────────────────────────────────
  const [inactiveIds, setInactiveIds] = useState<string[]>(() =>
    storage.get<string[]>(KEY_INACTIVE, []),
  )

  // ── Visit mode (auto / manual) ─────────────────────────────────────────────
  const [visitMode, setVisitModeState] = useState<'auto' | 'manual'>(() =>
    storage.get<'auto' | 'manual'>(KEY_VISIT_MODE, 'auto'),
  )
  const [manualVisits, setManualVisitsState] = useState<Record<number, string>>(() =>
    storage.get<Record<number, string>>(KEY_MANUAL_VISITS, {}),
  )

  function setVisitMode(mode: 'auto' | 'manual') {
    setVisitModeState(mode)
    storage.set(KEY_VISIT_MODE, mode)
    setResult(null)
  }

  function setManualVisit(weekIdx: number, empId: string) {
    const next = { ...manualVisits, [weekIdx]: empId }
    if (!empId) delete next[weekIdx]
    setManualVisitsState(next)
    storage.set(KEY_MANUAL_VISITS, next)
    setResult(null)
  }

  function toggleInactive(empId: string) {
    const next = inactiveIds.includes(empId)
      ? inactiveIds.filter(id => id !== empId)
      : [...inactiveIds, empId]
    setInactiveIds(next)
    storage.set(KEY_INACTIVE, next)
    setResult(null)
  }

  // ── Generation params ──────────────────────────────────────────────────────
  const [startDate, setStartDate]   = useState(smartStartDate)
  const [weeks, setWeeks]           = useState(13)
  const [autoVac, setAutoVac]       = useState(true)
  const [result, setResult]         = useState<AIResult | null>(null)
  const [applied, setApplied]       = useState(false)
  const [resultTab, setResultTab]   = useState<'summary' | 'preview'>('summary')

  // ── سياق الجدول السابق (للاستمرارية التلقائية) ────────────────────────────
  const [prevContext, setPrevContext] = useState(() => ({
    endDate:    storage.get<string>(KEY_PREV_END_DATE,  ''),
    visitEmpId: storage.get<string>(KEY_PREV_VISIT_EMP, ''),
    vacEmpIds:  storage.get<string[]>(KEY_PREV_VAC_EMPS, []),
  }))

  /** تحديث تاريخ نهاية الجدول السابق يدوياً → يضبط تاريخ البداية تلقائياً */
  function updatePrevEndDate(date: string) {
    const next = { ...prevContext, endDate: date }
    setPrevContext(next)
    storage.set(KEY_PREV_END_DATE, date)
    if (date) {
      const d = new Date(date + 'T00:00:00')
      d.setDate(d.getDate() + 1)
      if (d.getDay() === 0) {
        setStartDate(toISODate(d))
        setResult(null)
      }
    }
  }

  // ── Persistence helpers ────────────────────────────────────────────────────
  const saveEmpConfigs = useCallback((cfgs: EmployeeAIConfig[]) => {
    setEmpConfigs(cfgs)
    storage.set(KEY_EMPCFG, cfgs)
  }, [])

  const saveVacations = useCallback((vacs: VacationWeek[]) => {
    setVacations(vacs)
    storage.set(KEY_VACATIONS, vacs)
  }, [])

  // ── Config handlers ────────────────────────────────────────────────────────
  function updateEmpCfg(empId: string, patch: Partial<EmployeeAIConfig>) {
    saveEmpConfigs(empConfigs.map(c => c.employeeId === empId ? { ...c, ...patch } : c))
    setResult(null)
  }

  function updateEmpPriority(empId: string, idx: number, brId: string) {
    const cfg  = empConfigs.find(c => c.employeeId === empId)
    if (!cfg) return
    const pris = Array.from({ length: 3 }, (_, i) => cfg.branchPriorities?.[i] ?? '')
    pris[idx]  = brId
    saveEmpConfigs(
      empConfigs.map(c => c.employeeId === empId
        ? { ...c, branchPriorities: pris.filter(Boolean) }
        : c,
      ),
    )
    setResult(null)
  }

  function addVacation() {
    const v: VacationWeek = {
      id: uid(),
      employeeId: agentList[0]?.id ?? '',
      weekStart:  nextSunday(),
    }
    saveVacations([...vacations, v])
  }

  function updateVacation(id: string, patch: Partial<VacationWeek>) {
    saveVacations(vacations.map(v => v.id === id ? { ...v, ...patch } : v))
  }

  function removeVacation(id: string) {
    saveVacations(vacations.filter(v => v.id !== id))
  }

  // Preview auto-vacations without generating
  function handlePreviewAutoVac() {
    const preview = autoAssignVacations(agentList, vacations, startDate, weeks, empConfigs)
    saveVacations([...vacations, ...preview])
  }

  // ── Visit pool (for manual mode dropdowns) ────────────────────────────────
  // كل الموظفين مؤهلون للزيارة (ليس فقط موظفو المنيا)
  const visitPool = useMemo(() => {
    const DEDICATED = new Set(['emp-26', 'emp-41', 'emp-22'])
    return agentList.filter(e => {
      if (inactiveIds.includes(e.id)) return false
      if (DEDICATED.has(e.id)) return false
      return true
    })
  }, [agentList, inactiveIds])

  // ── Generate ───────────────────────────────────────────────────────────────
  function handleGenerate() {
    setApplied(false)

    // تحقق إذا الجدول الجديد يكمل مباشرةً الجدول السابق
    const isConsecutive = prevContext.endDate
      ? addDays(prevContext.endDate, 1) === startDate
      : false

    const config: AIConfig = {
      startDate, weeks, empConfigs, vacations,
      visitCounts, autoVacation: autoVac,
      inactiveEmployees: inactiveIds,
      visitMode,
      manualVisits,
      // سياق الجدول السابق (فقط لو الجداول متتالية)
      prevPeriodVisitEmpId: isConsecutive ? prevContext.visitEmpId || undefined : undefined,
      prevPeriodVacEmpIds:  isConsecutive ? prevContext.vacEmpIds  : [],
    }
    setResult(generateAISchedule(allEmp, branches, config))
  }

  const weekOffsetInfo = useMemo(() => calcWeekOffset(startDate), [startDate])

  // ── Apply ──────────────────────────────────────────────────────────────────
  function handleApply() {
    if (!result) return

    // كل المدخلات = الجدول الجديد + المدخلات الرجعية (أيام راحة قبل البداية)
    const allNewEntries = [...result.entries, ...result.retroactiveEntries]
    const allNewDates   = [...new Set(allNewEntries.map(e => e.date))]

    // overwriteEntries: يمسح أي مدخلات قديمة للأيام المغطاة ثم يضيف الجديدة
    // يمنع التكرار ويضمن استبدال مدخلات الجدول القديم للأيام الرجعية
    overwriteEntries(allNewEntries, allNewDates)

    setVisitCounts(result.visitCounts)
    storage.set(KEY_VISITS, result.visitCounts)

    // Merge auto-vacations into stored vacations so they persist
    if (result.autoVacationsAdded.length) {
      saveVacations([...vacations, ...result.autoVacationsAdded])
    }

    // ── حفظ سياق الجدول للدورة القادمة ──────────────────────────────────────
    const newEndDate    = addDays(startDate, weeks * 7 - 1)
    const lastWeekSun   = addDays(startDate, (weeks - 1) * 7)
    const lastVisitInfo = result.weekVisits.find(wv => wv.weekStart === lastWeekSun)
    const allVacIds     = [...new Set(
      [...vacations, ...result.autoVacationsAdded].map(v => v.employeeId),
    )]

    storage.set(KEY_PREV_END_DATE,  newEndDate)
    storage.set(KEY_PREV_VISIT_EMP, lastVisitInfo?.employee.id ?? '')
    storage.set(KEY_PREV_VAC_EMPS,  allVacIds)
    setPrevContext({ endDate: newEndDate, visitEmpId: lastVisitInfo?.employee.id ?? '', vacEmpIds: allVacIds })

    setApplied(true)
  }

  // ── Derived ────────────────────────────────────────────────────────────────
  const agentCfgs  = empConfigs.filter(c => allEmp.find(e => e.id === c.employeeId)?.role === 'Agent')
  const seniorCfgs = empConfigs.filter(c => allEmp.find(e => e.id === c.employeeId)?.role === 'Senior')

  const warnsByBranch = useMemo(() => {
    if (!result) return {} as Record<string, AIWarning[]>
    return result.warnings.reduce<Record<string, AIWarning[]>>((acc, w) => {
      ;(acc[w.branchId] ??= []).push(w)
      return acc
    }, {})
  }, [result])

  const stats = useMemo(() => {
    if (!result) return null
    return {
      branch: result.entries.filter(e => e.cellType === 'branch').length,
      visit:  result.entries.filter(e => e.cellType === 'visit').length,
      annual: result.entries.filter(e => e.cellType === 'annual').length,
    }
  }, [result])

  const isSunday = new Date(startDate).getDay() === 0

  // هل الجدول الجديد يكمل الجدول السابق مباشرةً؟
  const isConsecutiveToPrev = prevContext.endDate
    ? addDays(prevContext.endDate, 1) === startDate
    : false

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto" dir="rtl">

      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: 'linear-gradient(135deg,#6B21A8,#4C1D95)' }}
        >
          <Sparkles size={20} color="white" />
        </div>
        <div>
          <h1 className="text-xl font-black" style={{ color: 'var(--text-primary)' }}>
            توليد جدول ذكي
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            لمنطقة جنوب المنيا
          </p>
        </div>
      </div>

      {region === 'north' && (
        <p role="note" className="card p-4 mb-4 text-sm font-semibold" style={{ color: 'var(--warn-text)' }}>
          الجدول الذكي بيشتغل لمنطقة الجنوب بس. أي جدول تطبقه من هنا هيتسجل في الجنوب، مش الشمال.
        </p>
      )}

      {/* ── 1. Period ───────────────────────────────────────────────────── */}
      <SectionCard title="فترة التوليد" icon={CalendarDays}>

        {/* حقل تاريخ نهاية الجدول السابق */}
        <label className="block mb-3">
          <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            آخر يوم في الجدول السابق (سبت) — لاستمرارية تلقائية
          </span>
          <input
            type="date"
            value={prevContext.endDate}
            onChange={e => updatePrevEndDate(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm font-semibold outline-none border"
            style={{
              background: 'var(--bg-input)',
              borderColor: prevContext.endDate ? 'rgba(134,239,172,0.3)' : 'var(--border-strong)',
              color: prevContext.endDate ? 'var(--good-text)' : 'var(--text-secondary)',
            }}
          />
          {prevContext.endDate && (
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
              تاريخ البداية المقترح: {addDays(prevContext.endDate, 1)}
            </p>
          )}
        </label>

        {/* شريط الاستمرارية */}
        {isConsecutiveToPrev && (
          <div
            className="mb-3 p-2.5 rounded-xl flex items-center gap-2"
            style={{ background: 'rgba(134,239,172,0.08)', border: '1px solid rgba(134,239,172,0.2)' }}
          >
            <CheckCircle size={13} color="var(--good-text)" className="flex-shrink-0" />
            <p className="text-xs" style={{ color: 'var(--good-text)' }}>
              ✓ استمرارية تلقائية — الجدول يكمل الجدول السابق بنفس الريتم
              {prevContext.visitEmpId && (
                <span style={{ color: 'var(--text-secondary)' }}>
                  {' '}· آخر فيزيت: {allEmp.find(e => e.id === prevContext.visitEmpId)?.name ?? prevContext.visitEmpId}
                </span>
              )}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 mb-4">
          <label className="block">
            <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              تاريخ البداية (لازم أحد)
            </span>
            <input
              type="date"
              value={startDate}
              onChange={e => { setStartDate(e.target.value); setResult(null) }}
              className="w-full rounded-xl px-3 py-2.5 text-sm font-semibold outline-none border"
              style={{
                background: 'var(--bg-input)', borderColor: isSunday ? 'var(--border-strong)' : 'rgba(252,100,100,0.4)',
                color: 'var(--text-primary)',
              }}
            />
            {!isSunday && (
              <p className="text-xs mt-1" style={{ color: 'var(--bad-text)' }}>⚠ لازم يكون يوم أحد</p>
            )}
          </label>
          <label className="block">
            <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              عدد الأسابيع
            </span>
            <select
              value={weeks}
              onChange={e => { setWeeks(Number(e.target.value)); setResult(null) }}
              className="w-full rounded-xl px-3 py-2.5 text-sm font-semibold outline-none border"
              style={{ background: 'var(--bg-input)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
            >
              {[1,2,3,4,6,8,12,13].map(n => (
                <option key={n} value={n} style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>{n} {n === 1 ? 'أسبوع' : n <= 10 ? 'أسابيع' : 'أسبوعاً'} {n === 13 ? '(ربع سنة)' : ''}</option>
              ))}
            </select>
          </label>
        </div>

        {/* Auto vacation toggle */}
        <button
          onClick={() => setAutoVac(v => !v)}
          className="flex items-center gap-2.5 w-full p-3 rounded-xl transition-colors"
          style={{
            background: autoVac ? 'rgba(107,33,168,0.15)' : 'var(--bg-elevated)',
            border: `1px solid ${autoVac ? 'rgba(192,132,252,0.3)' : 'var(--border-strong)'}`,
          }}
        >
          <div
            className="w-9 h-5 rounded-full relative transition-colors flex-shrink-0"
            style={{ background: autoVac ? '#6B21A8' : 'var(--bg-elevated)' }}
          >
            <div
              className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
              style={{ left: autoVac ? '18px' : '2px' }}
            />
          </div>
          <div className="text-right">
            <p className="text-xs font-bold" style={{ color: autoVac ? 'var(--we-text)' : 'var(--text-secondary)' }}>
              توزيع إجازات سنوية تلقائي
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
              كل موظف يأخذ أسبوع إجازة لو لم يتم إدخالها يدوياً — توزيع متوازن
            </p>
          </div>
        </button>

        {/* Shift info */}
        <div
          className="mt-3 rounded-xl p-3 flex gap-2"
          style={{ background: 'rgba(107,33,168,0.1)', border: '1px solid rgba(192,132,252,0.15)' }}
        >
          <Info size={14} className="flex-shrink-0 mt-0.5" color="var(--we-text)" />
          <div className="text-xs space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
            <p><strong style={{ color: 'var(--we-text)' }}>شيفت A (أسبوع 1):</strong> سبت + ثلاثاء + أربعاء</p>
            <p><strong style={{ color: 'var(--warn-text)' }}>شيفت B (أسبوع 1):</strong> أحد + اثنين + خميس + جمعة</p>
            <p style={{ color: 'var(--text-tertiary)' }}>الأسبوع 2: يتعكسان — الترتيب: فروع صغيرة ← دير/جديدة ← ملوي/أبوقرقاص ← فيزيت ← المنيا</p>
            <p style={{ marginTop: 4, color: weekOffsetInfo === 0 ? 'var(--good-text)' : 'var(--warn-text)' }}>
              <strong>تتابع الأسابيع:</strong>{' '}
              {weekOffsetInfo === 0
                ? '✓ يبدأ من نفس نقطة المرجع (B ثقيل)'
                : '↔ مُعاد ضبطه — الأسبوع الأول سيكون A ثقيل'}
            </p>
          </div>
        </div>
      </SectionCard>

      {/* ── 2. Vacations ────────────────────────────────────────────────── */}
      <SectionCard
        title={`إجازات الموظفين${vacations.length ? ` (${vacations.length})` : ''}`}
        icon={CalendarDays}
        extra={
          <button
            onClick={handlePreviewAutoVac}
            className="flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition-colors"
            style={{
              background: 'rgba(107,33,168,0.2)',
              border: '1px solid rgba(192,132,252,0.25)',
              color: 'var(--we-text)',
            }}
            title="توزيع إجازات متوازن تلقائياً للموظفين الذين ليس لديهم إجازة"
          >
            <Shuffle size={12} />
            توزيع تلقائي
          </button>
        }
      >
        <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
          كل إجازة = 5 أيام أحد→خميس تُحسب من الرصيد السنوي — للـ Agents فقط
        </p>

        {vacations.length === 0 && (
          <p className="text-xs py-2" style={{ color: 'var(--text-tertiary)' }}>
            لا يوجد إجازات مدخلة — يمكن استخدام "توزيع تلقائي" أو إضافة يدوياً
          </p>
        )}

        <div className="space-y-2 mb-3 max-h-72 overflow-y-auto">
          {vacations.map(v => {
            const emp = allEmp.find(e => e.id === v.employeeId)
            const isAuto = v.id.startsWith('auto-')
            return (
              <div
                key={v.id}
                className="flex items-center gap-2 p-2.5 rounded-xl"
                style={{
                  background: isAuto ? 'rgba(107,33,168,0.08)' : 'var(--bg-input)',
                  border: `1px solid ${isAuto ? 'rgba(192,132,252,0.15)' : 'var(--border-strong)'}`,
                }}
              >
                {isAuto && (
                  <span
                    className="text-[11px] font-bold px-1 py-0.5 rounded flex-shrink-0"
                    style={{ background: 'rgba(192,132,252,0.2)', color: 'var(--we-text)' }}
                  >تلقائي</span>
                )}
                <select
                  value={v.employeeId}
                  onChange={e => updateVacation(v.id, { employeeId: e.target.value })}
                  className="flex-1 rounded-lg px-2 py-1.5 text-xs outline-none min-w-0"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: 'none' }}
                >
                  {agentList.map(e => (
                    <option key={e.id} value={e.id} style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>{getEmpDisplay(e)}</option>
                  ))}
                </select>

                <input
                  type="date"
                  value={v.weekStart}
                  onChange={e => updateVacation(v.id, { weekStart: e.target.value })}
                  className="rounded-lg px-2 py-1.5 text-xs outline-none flex-shrink-0"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: 'none' }}
                />

                {emp && <Badge type={classifyEmp(emp)} />}

                <button aria-label="حذف"
                  onClick={() => removeVacation(v.id)}
                  className="p-1 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0"
                  style={{ color: 'var(--text-tertiary)' }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )
          })}
        </div>

        <button
          onClick={addVacation}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl transition-colors hover:bg-white/5"
          style={{ color: 'var(--we-text)', border: '1px dashed rgba(192,132,252,0.3)' }}
        >
          <Plus size={13} />
          إضافة إجازة يدوياً
        </button>
      </SectionCard>

      {/* ── 3. Visit config ─────────────────────────────────────────────── */}
      <SectionCard title="إعدادات الزيارة الخارجية" icon={Eye} defaultOpen={false}>
        {/* Mode toggle */}
        <div className="flex gap-2 mb-4">
          {(['auto', 'manual'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => setVisitMode(mode)}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold transition-colors"
              style={{
                background: visitMode === mode
                  ? mode === 'auto' ? 'rgba(107,33,168,0.3)' : 'rgba(245,158,11,0.2)'
                  : 'var(--bg-elevated)',
                border: `1px solid ${visitMode === mode
                  ? mode === 'auto' ? 'rgba(192,132,252,0.4)' : 'rgba(252,211,77,0.35)'
                  : 'var(--bg-elevated)'}`,
                color: visitMode === mode
                  ? mode === 'auto' ? 'var(--we-text)' : 'var(--warn-text)'
                  : 'var(--text-tertiary)',
              }}
            >
              {mode === 'auto' ? '🎲 عشوائي تلقائي' : '✋ يدوي (أختار بنفسي)'}
            </button>
          ))}
        </div>

        {visitMode === 'auto' && (
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            الخوارزمية تختار من كل الموظفين (WE:IBS = 2:1) — حد أقصى زيارتين لكل موظف في الدورة، توزيع عادل على الجميع
          </p>
        )}

        {visitMode === 'manual' && (
          <div>
            <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
              اختر موظف الزيارة لكل أسبوع — لو تركت فارغاً الخوارزمية تختار تلقائياً
            </p>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {Array.from({ length: weeks }, (_, i) => {
                const weekSun = addDays(startDate, i * 7)
                const selId   = manualVisits[i] ?? ''
                const selEmp  = visitPool.find(e => e.id === selId)
                return (
                  <div
                    key={i}
                    className="flex items-center gap-2.5 p-2 rounded-xl"
                    style={{
                      background: selId ? 'rgba(245,158,11,0.06)' : 'var(--bg-input)',
                      border: `1px solid ${selId ? 'rgba(252,211,77,0.15)' : 'var(--border-strong)'}`,
                    }}
                  >
                    <span
                      className="text-[11px] font-black w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-tertiary)' }}
                    >
                      {i + 1}
                    </span>
                    <span className="text-[11px] flex-shrink-0 tabular-nums" style={{ color: 'var(--text-secondary)', minWidth: 74 }}>
                      {weekSun}
                    </span>
                    <select
                      value={selId}
                      onChange={e => setManualVisit(i, e.target.value)}
                      className="flex-1 rounded-lg px-2 py-1.5 text-xs outline-none"
                      style={{
                        background: 'var(--bg-elevated)',
                        color: selId ? 'var(--text-primary)' : 'var(--text-tertiary)',
                        border: 'none',
                      }}
                    >
                      <option value="" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>— تلقائي</option>
                      {visitPool.map(e => (
                        <option key={e.id} value={e.id} style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                          {getEmpDisplay(e)} ({classifyEmp(e)})
                        </option>
                      ))}
                    </select>
                    {selEmp && <Badge type={classifyEmp(selEmp)} />}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </SectionCard>

      {/* ── 4. Employee configs ──────────────────────────────────────────── */}
      <SectionCard
        title={`إعدادات الموظفين${inactiveIds.length ? ` — ${inactiveIds.length} موقف` : ''}`}
        icon={Users}
        defaultOpen={false}
      >
        <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
          الفرع الأساسي لكل موظف وشيفت البداية (A أو B) — يتعكسان كل أسبوع.{' '}
          <span style={{ color: 'var(--bad-text)' }}>أيقونة <UserX size={10} className="inline" /> تعني الموظف منقول ولا يدخل التوزيع.</span>
        </p>

        {/* Agents */}
        <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: 'var(--text-tertiary)' }}>
          Agents — {agentCfgs.length} موظف
        </p>
        <div className="space-y-1.5 mb-5">
          {agentCfgs.map(cfg => {
            const emp      = allEmp.find(e => e.id === cfg.employeeId)
            if (!emp) return null
            const inactive = inactiveIds.includes(cfg.employeeId)
            const allowed  = getAllowedBranches(cfg.homeBranchId)
            const pris     = cfg.branchPriorities ?? []
            return (
              <div
                key={cfg.employeeId}
                className="rounded-xl p-2.5"
                style={{
                  background: inactive ? 'rgba(239,68,68,0.06)' : 'var(--bg-input)',
                  border: `1px solid ${inactive ? 'rgba(239,68,68,0.25)' : 'var(--border-strong)'}`,
                  opacity: inactive ? 0.7 : 1,
                }}
              >
                {/* ── الصف الرئيسي ── */}
                <div className="flex items-center gap-2">
                  <Badge type={classifyEmp(emp)} />
                  <span
                    className={`flex-1 text-xs font-semibold truncate ${inactive ? 'line-through' : ''}`}
                    style={{ color: inactive ? 'var(--text-secondary)' : 'var(--text-primary)' }}
                  >
                    {getEmpDisplay(emp)}
                  </span>
                  {!inactive && (
                    <>
                      <select
                        value={cfg.homeBranchId}
                        onChange={e => updateEmpCfg(cfg.employeeId, { homeBranchId: e.target.value })}
                        className="rounded-lg px-2 py-1 text-xs outline-none flex-shrink-0"
                        style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: 'none', minWidth: 100 }}
                      >
                        {BRANCH_OPTIONS.map(b => (
                          <option key={b.id} value={b.id} style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>{b.name}</option>
                        ))}
                      </select>
                      <ShiftToggle
                        value={cfg.shift ?? 'A'}
                        onChange={s => updateEmpCfg(cfg.employeeId, { shift: s })}
                      />
                    </>
                  )}
                  {inactive && (
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{ background: 'rgba(239,68,68,0.2)', color: 'var(--bad-text)' }}
                    >منقول</span>
                  )}
                  <button
                    onClick={() => toggleInactive(cfg.employeeId)}
                    title={inactive ? 'إعادة تفعيل الموظف' : 'إيقاف — الموظف منقول'}
                    className="p-1.5 rounded-lg transition-colors flex-shrink-0"
                    style={{
                      background: inactive ? 'rgba(239,68,68,0.15)' : 'var(--bg-elevated)',
                      color: inactive ? 'var(--bad-text)' : 'var(--text-tertiary)',
                    }}
                  >
                    <UserX size={12} />
                  </button>
                </div>

                {/* ── أولوية التغطية (3 فروع مرتَّبة) ── */}
                {!inactive && (
                  <div className="flex items-center gap-1.5 mt-1.5 pr-1">
                    <span className="text-[11px] font-bold flex-shrink-0" style={{ color: 'var(--text-tertiary)' }}>
                      أولوية:
                    </span>
                    {[0, 1, 2].map(i => (
                      <div key={i} className="flex items-center gap-0.5 flex-shrink-0">
                        <span
                          className="text-[8px] font-black w-3 h-3 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{
                            background: pris[i]
                              ? 'rgba(192,132,252,0.25)'
                              : 'var(--bg-elevated)',
                            color: pris[i] ? 'var(--we-text)' : 'var(--text-tertiary)',
                          }}
                        >
                          {i + 1}
                        </span>
                        <select
                          value={pris[i] ?? ''}
                          onChange={e => updateEmpPriority(cfg.employeeId, i, e.target.value)}
                          className="rounded outline-none text-[11px]"
                          style={{
                            background: pris[i] ? 'rgba(192,132,252,0.1)' : 'var(--bg-elevated)',
                            border: `1px solid ${pris[i] ? 'rgba(192,132,252,0.2)' : 'var(--border-strong)'}`,
                            color: pris[i] ? 'var(--text-primary)' : 'var(--text-tertiary)',
                            padding: '1px 4px',
                            minWidth: 72,
                          }}
                        >
                          <option value="" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>— غير محدد</option>
                          {allowed.map(brId => (
                            <option key={brId} value={brId} style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                              {BR_NAME[brId] ?? branchNameById(brId)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                    {pris.length > 0 && (
                      <button
                        onClick={() => updateEmpCfg(cfg.employeeId, { branchPriorities: [] })}
                        className="text-[11px] px-1.5 py-0.5 rounded flex-shrink-0"
                        style={{ color: 'var(--text-tertiary)', border: '1px solid var(--border-strong)' }}
                        title="مسح الأولويات"
                      >
                        مسح
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Seniors */}
        <p className="text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: 'var(--text-tertiary)' }}>
          Seniors
        </p>
        <div className="space-y-1.5">
          {seniorCfgs.map(cfg => {
            const emp = allEmp.find(e => e.id === cfg.employeeId)
            if (!emp) return null
            const isMallawy = cfg.employeeId === SENIOR_MALLAWY
            const isMinya   = ALL_SENIORS_MINYA.includes(cfg.employeeId)
            return (
              <div
                key={cfg.employeeId}
                className="flex items-center gap-2 p-2.5 rounded-xl"
                style={{ background: 'var(--bg-input)', border: '1px solid var(--border-strong)' }}
              >
                <span className="flex-1 text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {getEmpDisplay(emp)}
                </span>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{
                    background: isMallawy ? 'rgba(34,197,94,0.12)' : 'rgba(251,191,36,0.12)',
                    color: isMallawy ? 'var(--good-text)' : 'var(--warn-text)',
                  }}
                >
                  {isMallawy ? 'ملوي ثابت' : isMinya ? 'دوري المنيا' : 'سينيور'}
                </span>
                {!isMallawy && (
                  <ShiftToggle
                    value={cfg.shift ?? 'A'}
                    onChange={s => updateEmpCfg(cfg.employeeId, { shift: s })}
                  />
                )}
                {isMallawy && (
                  <span className="text-[11px] flex-shrink-0" style={{ color: 'var(--text-tertiary)' }}>
                    أحد–خميس
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </SectionCard>

      {/* ── Generate button ──────────────────────────────────────────────── */}
      <div className="mb-6">
        <button
          onClick={handleGenerate}
          disabled={!isSunday}
          className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98]"
          style={{
            background: isSunday
              ? 'linear-gradient(135deg,#6B21A8,#4C1D95)'
              : 'var(--bg-elevated)',
            color:      isSunday ? 'white' : 'var(--text-tertiary)',
            boxShadow:  isSunday ? '0 4px 24px rgba(107,33,168,0.4)' : 'none',
            cursor:     isSunday ? 'pointer' : 'not-allowed',
          }}
        >
          <Wand2 size={22} />
          توليد الجدول بالذكاء الاصطناعي
        </button>
      </div>

      {/* ── Results ──────────────────────────────────────────────────────── */}
      {result && (
        <div
          className="rounded-2xl border mb-6"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
        >
          {/* Stats bar */}
          {stats && (
            <div
              className="grid grid-cols-3 border-b px-5 py-4"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Stat label="إدخالات فرع"   value={stats.branch} color="var(--we-text)" />
              <Stat label="زيارات خارجية" value={stats.visit}  color="var(--warn-text)" />
              <Stat label="إجازات سنوية"  value={stats.annual} color="var(--good-text)" />
            </div>
          )}

          {/* Tabs */}
          <div
            className="flex border-b px-5 gap-1 pt-3"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            {([
              { id: 'summary', label: 'ملخص',         icon: BarChart2 },
              { id: 'preview', label: 'معاينة الجدول', icon: Eye       },
            ] as const).map(tab => (
              <button
                key={tab.id}
                onClick={() => setResultTab(tab.id)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-t-lg transition-colors"
                style={{
                  color:       resultTab === tab.id ? 'var(--we-text)' : 'var(--text-secondary)',
                  background:  resultTab === tab.id ? 'rgba(107,33,168,0.15)' : 'transparent',
                  borderBottom: resultTab === tab.id ? '2px solid #C084FC' : '2px solid transparent',
                }}
              >
                <tab.icon size={13} />
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Summary tab ── */}
          {resultTab === 'summary' && (
            <div className="px-5 py-4 space-y-5">

              {result.autoVacationsAdded.length > 0 && (
                <div
                  className="p-3 rounded-xl flex items-start gap-2"
                  style={{ background: 'rgba(107,33,168,0.12)', border: '1px solid rgba(192,132,252,0.2)' }}
                >
                  <Sparkles size={14} color="var(--we-text)" className="flex-shrink-0 mt-0.5" />
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    تم توزيع إجازات تلقائية على{' '}
                    <strong style={{ color: 'var(--we-text)' }}>{result.autoVacationsAdded.length}</strong>
                    {' '}موظف بشكل متوازن عبر الفترة
                  </p>
                </div>
              )}

              {result.weekVisits.length > 0 && (
                <div>
                  <p className="text-xs font-bold mb-2" style={{ color: 'var(--text-secondary)' }}>
                    توزيع الزيارات الخارجية
                  </p>
                  <div className="space-y-1.5">
                    {result.weekVisits.map((wv, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-2.5 rounded-xl"
                        style={{ background: 'var(--bg-input)', border: '1px solid var(--border-strong)' }}
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-semibold truncate block" style={{ color: 'var(--text-primary)' }}>
                            {getEmpDisplay(wv.employee)}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
                            {fmtDate(wv.weekStart)}
                          </span>
                        </div>
                        <Badge type={wv.empType} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.warnings.length > 0 ? (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle size={14} color="var(--warn-text)" />
                    <p className="text-xs font-bold" style={{ color: 'var(--warn-text)' }}>
                      {result.warnings.length} تحذير — نقص تغطية
                    </p>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {Object.entries(warnsByBranch).map(([brId, warns]) => (
                      <div
                        key={brId}
                        className="p-2.5 rounded-xl"
                        style={{ background: 'rgba(252,211,77,0.06)', border: '1px solid rgba(252,211,77,0.15)' }}
                      >
                        <p className="text-xs font-bold mb-1" style={{ color: 'var(--warn-text)' }}>
                          {BR_NAME[brId] ?? branchNameById(brId)} — {warns.length} يوم
                        </p>
                        {warns.slice(0, 3).map((w, i) => (
                          <p key={i} className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {fmtDate(w.date)} ← محتاج {w.need} / وُجد {w.got}
                          </p>
                        ))}
                        {warns.length > 3 && (
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                            +{warns.length - 3} أيام أخرى
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <CheckCircle size={14} color="var(--good-text)" />
                  <p className="text-xs font-semibold" style={{ color: 'var(--good-text)' }}>
                    لا يوجد تحذيرات — التغطية مكتملة ✓
                  </p>
                </div>
              )}

              <ApplyButton applied={applied} onApply={handleApply} />
            </div>
          )}

          {/* ── Preview tab ── */}
          {resultTab === 'preview' && (
            <div className="px-5 py-4 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  {result.entries.length} خلية — {weeks} أسبوع من {startDate}
                </p>
                <button
                  onClick={async () => (await import('@/lib/exportScheduleXlsx')).exportAIScheduleXlsx(eligible, branches, result.entries, startDate, weeks)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors"
                  style={{
                    background: 'rgba(34,197,94,0.14)',
                    border: '1px solid rgba(134,239,172,0.25)',
                    color: 'var(--good-text)',
                  }}
                >
                  <Download size={13} />
                  تصدير Excel
                </button>
              </div>

              <AIPreviewMatrix
                startDate={startDate}
                weeks={weeks}
                employees={eligible}
                branches={branches}
                entries={result.entries}
              />

              <ApplyButton applied={applied} onApply={handleApply} />
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      <div
        className="rounded-2xl border p-4"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}
      >
        <p className="text-[11px] font-bold uppercase tracking-widest mb-3" style={{ color: 'var(--text-tertiary)' }}>
          قواعد التوليد
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-1.5 gap-x-6">
          {[
            ['1️⃣', 'دلجا + بني أحمد + صفط: IBS ثابت، سبت–خميس، 9→16'],
            ['2️⃣', 'دير مواس + المنيا الجديدة: 1 يومياً، شيفتان أسبوعياً'],
            ['3️⃣', 'ملوي + أبوقرقاص: 2 يومياً، شيفتان، تعويض من الأقرب'],
            ['4️⃣', 'الفيزيت: أسبوع كامل أحد–خميس، WE ضعف IBS (2:1)'],
            ['5️⃣', 'المنيا: تستوعب كل الفائض، 2 وكلاء كحد أدنى يومياً'],
            ['🔁', 'السينيورز خارج الحساب — دوران شهري بين المنيا والجديدة'],
          ].map(([icon, text]) => (
            <div key={text as string} className="flex items-center gap-2">
              <span className="text-sm">{icon}</span>
              <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Apply button (reused in both tabs) ───────────────────────────────────────

function ApplyButton({ applied, onApply }: { applied: boolean; onApply: () => void }) {
  if (applied) {
    return (
      <div
        className="flex items-center justify-center gap-2 py-3.5 rounded-xl"
        style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(134,239,172,0.2)' }}
      >
        <CheckCircle size={16} color="var(--good-text)" />
        <span className="text-sm font-black" style={{ color: 'var(--good-text)' }}>تم تطبيق الجدول بنجاح ✓</span>
      </div>
    )
  }
  return (
    <button
      onClick={onApply}
      className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl font-black text-sm transition-all active:scale-[0.98]"
      style={{
        background: 'rgba(34,197,94,0.12)',
        border: '1px solid rgba(134,239,172,0.3)',
        color: 'var(--good-text)',
      }}
    >
      <Play size={16} />
      تطبيق الجدول على السيستم
    </button>
  )
}

// ── Branch colors (mirror SchedulePage) ──────────────────────────────────────

const PREVIEW_CELL: Record<string, { bg: string; fg: string; short: string }> = {
  'br-01': { bg: 'rgba(255,0,0,0.22)',     fg: 'var(--br-01)', short: 'ملوى'      },
  'br-02': { bg: 'rgba(112,48,160,0.28)',  fg: 'var(--br-02)', short: 'دير مواس'  },
  'br-03': { bg: 'rgba(100,221,109,0.20)', fg: 'var(--br-03)', short: 'دلجا'      },
  'br-04': { bg: 'rgba(0,102,0,0.30)',     fg: 'var(--br-04)', short: 'ابوقرقاص'  },
  'br-05': { bg: 'rgba(128,0,0,0.32)',     fg: 'var(--br-05)', short: 'المنيا'    },
  'br-06': { bg: 'rgba(255,255,0,0.16)',   fg: 'var(--br-06)', short: 'منيا ج.'   },
  'br-07': { bg: 'rgba(82,124,3,0.30)',    fg: 'var(--br-07)', short: 'بني أحمد'  },
  'br-08': { bg: 'rgba(0,64,128,0.30)',    fg: 'var(--br-08)', short: 'صفط'       },
}

function previewCellStyle(entry: ScheduleInput): { bg: string; fg: string; label: string } {
  const ct = entry.cellType ?? 'branch'
  if (ct === 'branch' && entry.branchId) {
    const s = PREVIEW_CELL[entry.branchId]
    return s ? { bg: s.bg, fg: s.fg, label: s.short } : { bg: 'rgba(107,33,168,0.2)', fg: 'var(--we-text)', label: branchNameById(entry.branchId) }
  }
  if (ct === 'visit')  return { bg: 'rgba(245,158,11,0.18)',  fg: 'var(--warn-text)', label: 'زيارة' }
  if (ct === 'off')    return { bg: 'rgba(75,85,99,0.28)',    fg: 'var(--text-secondary)', label: 'Off'   }
  if (ct === 'annual') return { bg: 'rgba(245,158,11,0.22)',  fg: 'var(--warn-text)', label: 'سنوي'  }
  if (ct === 'sick')   return { bg: 'rgba(239,68,68,0.22)',   fg: 'var(--bad-text)', label: 'مريض'  }
  if (ct === 'swap')   return { bg: 'rgba(20,184,166,0.22)',  fg: 'var(--teal-text)', label: '↔'     }
  return { bg: 'transparent', fg: 'var(--text-secondary)', label: '' }
}

// ── Preview matrix ────────────────────────────────────────────────────────────

function AIPreviewMatrix({
  startDate, weeks, employees, branches: _branches, entries,
}: {
  startDate: string
  weeks: number
  employees: Employee[]
  branches: { id: string; storeNameAr?: string; storeName: string }[]
  entries: ScheduleInput[]
}) {
  const days = useMemo(() => {
    const result: string[] = []
    const d = new Date(startDate + 'T00:00:00')
    for (let i = 0; i < weeks * 7; i++) {
      result.push(toISODate(d))
      d.setDate(d.getDate() + 1)
    }
    return result
  }, [startDate, weeks])

  const entryIndex = useMemo(() => {
    const m: Record<string, ScheduleInput> = {}
    for (const e of entries) m[`${e.employeeId}|${e.date}`] = e
    return m
  }, [entries])

  const agents  = useMemo(() => employees.filter(e => e.role !== 'Senior'), [employees])
  const seniors = useMemo(() => employees.filter(e => e.role === 'Senior'), [employees])
  const cols    = useMemo<(Employee | null)[]>(() => [...agents, null, ...seniors], [agents, seniors])

  const DOW_AR = ['أحد','اثنين','ثلاث','أربع','خميس','جمعة','سبت']
  const COL_W  = 72, DATE_W = 72, ROW_H = 44
  const bg     = 'var(--bg-input)', border = 'var(--bg-elevated)'

  return (
    <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 520, borderRadius: 12, border: `1px solid ${border}` }}>
      <table style={{ borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'fixed', minWidth: `${DATE_W + cols.length * COL_W}px` }}>
        <thead>
          <tr>
            <th style={{ position: 'sticky', top: 0, left: 0, zIndex: 40, width: DATE_W, background: 'var(--bg-surface)', borderBottom: `1px solid ${border}`, borderRight: `1px solid ${border}`, padding: '4px 6px', textAlign: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 700 }}>التاريخ</span>
            </th>
            {cols.map((emp) => emp === null ? (
              <th key="__sep__" style={{ position: 'sticky', top: 0, zIndex: 30, width: 16, background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }} />
            ) : (
              <th key={emp.id} style={{ position: 'sticky', top: 0, zIndex: 30, width: COL_W, background: 'var(--bg-surface)', borderBottom: `1px solid ${border}`, borderRight: `1px solid ${border}`, padding: '3px 2px', textAlign: 'center', verticalAlign: 'bottom' }}>
                <p style={{ fontSize: 11, color: 'var(--we-text)', fontWeight: 900 }}>{emp.employeeCode}</p>
                <p style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.2, overflow: 'hidden', maxHeight: 22 }}>
                  {(emp.nameEn || emp.name || emp.user).split(' ')[0]}
                </p>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map(date => {
            const dow  = new Date(date + 'T00:00:00').getDay()
            const isFri = dow === 5
            const isSat = dow === 6
            const rowBg = isFri ? 'rgba(255,204,0,0.06)' : isSat ? 'var(--bg-elevated)' : bg
            return (
              <tr key={date}>
                <td style={{ position: 'sticky', left: 0, zIndex: 10, width: DATE_W, background: rowBg, borderBottom: `1px solid ${border}`, borderRight: `1px solid ${border}`, padding: '2px 4px', textAlign: 'center', height: ROW_H }}>
                  <p style={{ fontSize: 11, fontWeight: 700, color: isFri ? 'var(--warn-text)' : 'var(--text-secondary)' }}>{DOW_AR[dow]}</p>
                  <p style={{ fontSize: 11, fontWeight: 900, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{date.slice(5)}</p>
                </td>
                {cols.map((emp) => emp === null ? (
                  <td key="__sep__" style={{ width: 16, background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border)' }} />
                ) : (
                  <td key={emp.id} style={{ width: COL_W, height: ROW_H, borderBottom: `1px solid ${border}`, borderRight: `1px solid ${border}`, padding: 2, background: rowBg }}>
                    {(() => {
                      const entry = entryIndex[`${emp.id}|${date}`]
                      if (!entry) return null
                      const cs = previewCellStyle(entry)
                      if (!cs.label) return null
                      return (
                        <div style={{ background: cs.bg, color: cs.fg, borderRadius: 5, padding: '2px 3px', fontSize: 11, fontWeight: 700, textAlign: 'center', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {cs.label}
                        </div>
                      )
                    })()}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ── Shift toggle (A / B) ──────────────────────────────────────────────────────

function ShiftToggle({ value, onChange }: { value: ShiftType; onChange: (s: ShiftType) => void }) {
  return (
    <div className="flex gap-1 flex-shrink-0">
      {(['A', 'B'] as ShiftType[]).map(s => (
        <button
          key={s}
          onClick={() => onChange(s)}
          className="text-xs font-black px-2.5 py-1 rounded-lg transition-colors"
          style={{
            background: value === s
              ? s === 'A' ? 'rgba(107,33,168,0.45)' : 'rgba(234,179,8,0.25)'
              : 'var(--bg-elevated)',
            color: value === s
              ? s === 'A' ? 'var(--we-text)' : 'var(--warn-text)'
              : 'var(--text-tertiary)',
          }}
        >
          {s}
        </button>
      ))}
    </div>
  )
}
