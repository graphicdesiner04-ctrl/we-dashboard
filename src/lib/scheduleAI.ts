import { branchNameById } from '@/lib/names'
// ── WE AI Schedule Generator — WEEKLY SHIFT SYSTEM ──────────────────────────
//
// ترتيب التنفيذ اليومي (ثابت لا يتغير):
//   1. الفروع الصغيرة  (دلجا br-03 + بني أحمد br-07 + صفط br-08)
//   2. دير مواس br-02 + المنيا الجديدة br-06
//   3. ملوي br-01 + أبوقرقاص br-04
//   4. الفيزيت  (أسبوع كامل أحد–خميس، موظف واحد من المنيا)
//   5. المنيا br-05  (امتصاص الفائض)
//   (السينيورز يُوضَعون أولاً خارج الحساب في كل خطوة)
//
// نظام الشيفت الأسبوعي:
//   ثقيل  = أحد + اثنين + خميس + جمعة  (4 أيام)
//   خفيف  = سبت + ثلاثاء + أربعاء      (3 أيام)
//   الأسبوع الزوجي  (0,2,4...):  B ثقيل — A خفيف
//   الأسبوع الفردي  (1,3,5...):  A ثقيل — B خفيف
//   في يوم الراحة (غير الخفيف): الموظف يأخذ "off" — لا يذهب للمنيا
//
// الفروع الصغيرة:
//   موظف IBS ثابت، سبت–خميس، إجازة جمعة
//   في حالة إجازته: يُؤخذ بديل IBS من أقرب فرع
//
// المنيا = مركز الاستيعاب: كل موظف غير مُوزَّع يذهب إليها

import { toISODate } from '@/lib/dates'
import type { Employee, Branch } from '@/types/hr'
import type { ScheduleInput } from '@/hooks/useSchedule'

// ── ترتيب جغرافي جنوب → شمال ────────────────────────────────────────────────
export const GEO_ORDER = [
  'br-03', // دلجا          (0)
  'br-02', // دير مواس      (1)
  'br-01', // ملوي           (2)
  'br-04', // أبوقرقاص      (3)
  'br-07', // بني أحمد      (4)
  'br-08', // صفط الخمار    (5)
  'br-05', // المنيا         (6)
  'br-06', // المنيا الجديدة (7)
]

// الحد الأقصى للمسافة الجغرافية بحسب الفرع الأصلي للموظف (مُصدَّر للـ UI)
// دير مواس (1) → ±1: دلجا..ملوي
// ملوي (2)       → ±1: دير مواس..أبوقرقاص
// أبوقرقاص (3)  → ±3: ملوي..المنيا
// المنيا (6)     → ±3: أبوقرقاص..الجديدة
// الجديدة (7)    → ±3: بني أحمد..الجديدة
export const MAX_GEO_BY_HOME: Record<string, number> = {
  'br-03': 2, // دلجا → يصل لملوي
  'br-02': 1, // دير مواس → دلجا ↔ ملوي
  'br-01': 1, // ملوي → دير مواس ↔ أبوقرقاص
  'br-04': 3, // أبوقرقاص → ملوي ↔ المنيا
  'br-07': 1, // بني أحمد (dedicated)
  'br-08': 1, // صفط (dedicated)
  'br-05': 3, // المنيا → أبوقرقاص ↔ الجديدة
  'br-06': 3, // الجديدة → بني أحمد ↔ الجديدة
}
function getMaxGeoDist(homeId: string): number {
  return MAX_GEO_BY_HOME[homeId] ?? 2
}

export const SMALL_BRANCHES = new Set(['br-03', 'br-07', 'br-08'])

// الفروع الصغيرة ← موظف IBS مخصص ثابت
const DEDICATED_MAP: Record<string, string> = {
  'emp-26': 'br-03',
  'emp-41': 'br-07',
  'emp-22': 'br-08',
}
const DEDICATED_IDS = new Set(Object.keys(DEDICATED_MAP))
// br-id → emp-id
const BRANCH_DEDICATED: Record<string, string> = Object.fromEntries(
  Object.entries(DEDICATED_MAP).map(([e, b]) => [b, e]),
)

// ── نظام الشيفت ───────────────────────────────────────────────────────────────
export type ShiftType = 'A' | 'B'

// الأيام الثقيلة: أحد(0) + اثنين(1) + خميس(4) + جمعة(5)
const HEAVY_DAYS = new Set([0, 1, 4, 5])
// الأيام الخفيفة: سبت(6) + ثلاثاء(2) + أربعاء(3)
const LIGHT_DAYS = new Set([6, 2, 3])

// هل الموظف يعمل اليوم؟
// الأسبوع الزوجي (0,2,4...): B ثقيل — A خفيف
// الأسبوع الفردي (1,3,5...): A ثقيل — B خفيف
export function isWorkDay(shift: ShiftType, weekNum: number, d: number): boolean {
  const isEvenWeek = weekNum % 2 === 0
  if (isEvenWeek) return shift === 'B' ? HEAVY_DAYS.has(d) : LIGHT_DAYS.has(d)
  return shift === 'A' ? HEAVY_DAYS.has(d) : LIGHT_DAYS.has(d)
}

// شيفت افتراضي لكل موظف — مأخوذ من جدول المرجع Schedule02.htm
const DEFAULT_SHIFTS: Record<string, ShiftType> = {
  // دير مواس br-02 — 3 موظفين A
  'emp-21': 'A', // 236311
  'emp-38': 'A', // 251614
  'emp-31': 'A', // 9071
  // ملوي br-01 — 1A + 3B
  'emp-24': 'A', // 216859
  'emp-28': 'B', // 8256
  'emp-34': 'B', // 7849
  'emp-23': 'B', // 8474
  // أبوقرقاص br-04 — 2A + 4B
  'emp-30': 'A', // 9070
  'emp-37': 'A', // 331230
  'emp-32': 'B', // 9072
  'emp-12': 'B', // 8287
  'emp-29': 'B', // 217432
  'emp-18': 'B', // 165124
  // المنيا الجديدة br-06 — 1A + 1B
  'emp-36': 'A', // 8141
  'emp-25': 'B', // 277026
  // المنيا br-05
  'emp-27': 'A', // 165419
  'emp-19': 'A', // 7702
  'emp-20': 'A', // 7703
  'emp-33': 'B', // 239015
  'emp-39': 'A', // 355561
  // السينيورز — يتبعون نظام الشيفت
  'emp-13': 'B', // احمد جلال (6813)
  'emp-14': 'B', // محمد هشام (7850)
  'emp-16': 'A', // علي محروس (5839)
  'emp-17': 'A', // احمد علاء (6882)
}

export function inferShift(empId: string): ShiftType {
  if (DEFAULT_SHIFTS[empId]) return DEFAULT_SHIFTS[empId]
  const n = parseInt(empId.replace('emp-', ''), 10)
  return isNaN(n) || n % 2 === 0 ? 'A' : 'B'
}

// ── السينيورز ─────────────────────────────────────────────────────────────────
export const SENIOR_MALLAWY  = 'emp-15' // احمد حسن بهاء — أحد-خميس فقط، بلا شيفت

// زوج شيفت B: محمد هشام (emp-14) + احمد جلال (emp-13) → يتبادلان المنيا/الجديدة شهرياً
export const SENIORS_SHIFT_B: string[] = ['emp-14', 'emp-13']
// زوج شيفت A: احمد علاء (emp-17) + علي محروس (emp-16) → يتبادلان المنيا/الجديدة شهرياً
export const SENIORS_SHIFT_A: string[] = ['emp-17', 'emp-16']
export const ALL_SENIORS_MINYA: string[] = [...SENIORS_SHIFT_B, ...SENIORS_SHIFT_A]

// سينيور ملوي يعمل أحد–خميس فقط، لا يتبع نظام الشيفت
const SENIOR_MALLAWY_DAYS = new Set([0, 1, 2, 3, 4])

// ── الفروع الأساسية ───────────────────────────────────────────────────────────
export const DEFAULT_HOME_BRANCHES: Record<string, string> = {
  'emp-26': 'br-03',                                                            // دلجا
  'emp-21': 'br-02', 'emp-38': 'br-02', 'emp-31': 'br-02',                    // دير مواس
  'emp-24': 'br-01', 'emp-28': 'br-01', 'emp-34': 'br-01', 'emp-23': 'br-01', // ملوي
  'emp-30': 'br-04', 'emp-37': 'br-04', 'emp-32': 'br-04', 'emp-12': 'br-04', // أبوقرقاص
  'emp-29': 'br-04', 'emp-18': 'br-05',                                        // وائل من المنيا
  'emp-41': 'br-07',                                                            // بني أحمد
  'emp-22': 'br-08',                                                            // صفط
  'emp-27': 'br-05', 'emp-19': 'br-05', 'emp-20': 'br-05',                    // المنيا
  'emp-33': 'br-05', 'emp-39': 'br-05',                                        // المنيا
  'emp-36': 'br-06', 'emp-25': 'br-06',                                        // المنيا الجديدة
}

// ── أنواع البيانات ────────────────────────────────────────────────────────────
export type EmployeeType = 'WE' | 'IBS'

export interface EmployeeAIConfig {
  employeeId:       string
  homeBranchId:     string
  shift:            ShiftType
  /** قائمة أولوية الفروع (حتى 3) — مرتبة: الأعلى أولوية أولاً */
  branchPriorities?: string[]
}

export interface VacationWeek {
  id:         string
  employeeId: string
  weekStart:  string // أحد ISO
}

export interface AIConfig {
  startDate:         string
  weeks:             number
  empConfigs:        EmployeeAIConfig[]
  vacations:         VacationWeek[]
  visitCounts:       Record<string, number>
  autoVacation:      boolean
  inactiveEmployees: string[]
  /** 'auto' = الخوارزمية تختار | 'manual' = يدوي من الـ UI */
  visitMode:         'auto' | 'manual'
  /** weekNum → empId — يُستخدم فقط عند visitMode = 'manual' */
  manualVisits:      Record<number, string>
  /**
   * سياق الجدول السابق — للاستمرارية عبر الدورات
   * prevPeriodVisitEmpId : موظف الفيزيت في آخر أسبوع من الجدول السابق
   * prevPeriodVacEmpIds  : كل موظفي الإجازة في الدورة السابقة (لا يأخذون تلقائياً مرة أخرى)
   */
  prevPeriodVisitEmpId?: string
  prevPeriodVacEmpIds?:  string[]
}

// مرجع الأسبوع: الأحد 5 أبريل 2026 = أسبوع 0 (زوجي) → شيفت B ثقيل
const WEEK_OFFSET_REF = '2026-04-05'

/** يحسب ضبط تتابع الأسابيع بين تاريخ المرجع وتاريخ بداية الجدول الجديد */
export function calcWeekOffset(startDate: string): number {
  const refMs   = new Date(WEEK_OFFSET_REF + 'T00:00:00').getTime()
  const startMs = new Date(startDate        + 'T00:00:00').getTime()
  const days    = Math.round((startMs - refMs) / 86_400_000)
  return (((Math.floor(days / 7)) % 2) + 2) % 2
}

export interface AIWarning {
  date:         string
  branchId:     string
  branchNameAr: string
  need:         number
  got:          number
}

export interface WeekVisitInfo {
  weekStart: string
  employee:  Employee
  empType:   EmployeeType
}

export interface AIResult {
  entries:            ScheduleInput[]
  /**
   * مدخلات ما قبل تاريخ البداية (أيام راحة رجعية)
   * تُضاف للجدول القديم عند التطبيق لمنع الفجوة البصرية بين الجدولين
   */
  retroactiveEntries: ScheduleInput[]
  warnings:           AIWarning[]
  visitCounts:        Record<string, number>
  weekVisits:         WeekVisitInfo[]
  autoVacationsAdded: VacationWeek[]
}

// ── مساعدات ───────────────────────────────────────────────────────────────────

export function classifyEmp(emp: Employee): EmployeeType {
  return /\d/.test(emp.user) ? 'IBS' : 'WE'
}

function geoIdx(brId: string): number {
  const i = GEO_ORDER.indexOf(brId)
  return i < 0 ? 4 : i
}

// يُعيد ترتيب المصفوفة دورياً حسب الشهر (لتغيير من "يُرسل للخارج" كل شهر)
function rotatePriority<T>(arr: T[], monthOffset: number): T[] {
  if (arr.length <= 1) return arr
  const offset = monthOffset % arr.length
  return [...arr.slice(offset), ...arr.slice(0, offset)]
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

function dow(iso: string): number {
  return new Date(iso + 'T00:00:00').getDay()
}

export function getSunday(iso: string): string {
  const d   = new Date(iso + 'T00:00:00')
  const day = d.getDay()
  d.setDate(d.getDate() - day)
  return toISODate(d)
}

// ── مساعد: الفرع الأصلي للموظف (مستوى الوحدة — مُستخدَم في فحص الإجازات الآمنة) ──
function getHomeBranch(empId: string, empConfigs?: EmployeeAIConfig[]): string {
  if (empConfigs) {
    const cfg = empConfigs.find(c => c.employeeId === empId)
    if (cfg?.homeBranchId) return cfg.homeBranchId
  }
  return DEFAULT_HOME_BRANCHES[empId] ?? 'br-05'
}

/**
 * هل الأسبوع weekSun آمن لإعطاء إجازة للموظف empId؟
 * قاعدة: بعد خصم هذا الموظف، لازم يبقى عدد كافٍ يغطي كل فرع حرج.
 */
function isSafeVacationWeek(
  empId:      string,
  weekSun:    string,
  agents:     Employee[],
  vacDays:    Set<string>,
  empConfigs?: EmployeeAIConfig[],
): boolean {
  const CRITICAL: Array<{ brId: string; need: number }> = [
    { brId: 'br-02', need: 1 },
    { brId: 'br-06', need: 1 },
    { brId: 'br-01', need: 2 },
    { brId: 'br-04', need: 2 },
  ]
  for (const { brId, need } of CRITICAL) {
    let available = 0
    for (const e of agents) {
      if (e.id === empId) continue // هذا الموظف في إجازة
      if (DEDICATED_IDS.has(e.id)) continue
      const home = getHomeBranch(e.id, empConfigs)
      if (Math.abs(geoIdx(home) - geoIdx(brId)) > getMaxGeoDist(home)) continue
      // تحقق أنه مش في إجازة هذا الأسبوع
      let onVac = false
      for (let i = 0; i < 5; i++) {
        if (vacDays.has(`${e.id}:${addDays(weekSun, i)}`)) { onVac = true; break }
      }
      if (!onVac) available++
    }
    if (available < need) return false
  }
  return true
}

// ── توزيع الإجازات تلقائياً ───────────────────────────────────────────────────
export function autoAssignVacations(
  agents:               Employee[],
  existingVacations:    VacationWeek[],
  startDate:            string,
  weeks:                number,
  empConfigs?:          EmployeeAIConfig[],
  prevPeriodVacEmpIds?: string[], // موظفو إجازة الدورة السابقة — لا يأخذون إجازة تلقائية مرة أخرى
): VacationWeek[] {
  const added      = [] as VacationWeek[]
  const allSundays = Array.from({ length: weeks }, (_, i) => addDays(startDate, i * 7))
  const periodEnd  = addDays(startDate, weeks * 7 - 1)

  const coveredIds = new Set([
    // إجازات مدخلة يدوياً في هذه الدورة
    ...existingVacations
      .filter(v => v.weekStart >= startDate && v.weekStart <= periodEnd)
      .map(v => v.employeeId),
    // موظفو الدورة السابقة لا يحتاجون إجازة تلقائية الآن
    ...(prevPeriodVacEmpIds ?? []),
  ])
  const needVac = agents.filter(e => !coveredIds.has(e.id))
  if (!needVac.length) return []

  // بناء مجموعة أيام الإجازات الحالية لفحص السلامة
  const vacDays = new Set<string>()
  for (const v of existingVacations) {
    for (let i = 0; i < 7; i++) {
      const d    = addDays(v.weekStart, i)
      const dDay = new Date(d + 'T00:00:00').getDay()
      if (dDay === 5 || dDay === 6) continue
      vacDays.add(`${v.employeeId}:${d}`)
    }
  }

  const weekLoad: Record<string, number> = {}
  for (const s of allSundays) weekLoad[s] = 0
  for (const v of existingVacations)
    if (allSundays.includes(v.weekStart))
      weekLoad[v.weekStart] = (weekLoad[v.weekStart] ?? 0) + 1

  const maxPerWeek = Math.ceil((needVac.length + existingVacations.length) / weeks) + 1
  const shuffled   = [...needVac].sort(() => Math.random() - 0.5)

  for (const emp of shuffled) {
    const avail = allSundays.filter(s => (weekLoad[s] ?? 0) < maxPerWeek)
    if (!avail.length) continue

    // فلترة الأسابيع الآمنة فقط — مفيش أسبوع آمن = تجاوز (الجدول الجاي)
    const safeWeeks = avail.filter(weekSun =>
      isSafeVacationWeek(emp.id, weekSun, agents, vacDays, empConfigs),
    )
    if (!safeWeeks.length) continue // مفيش أسبوع آمن → الإجازة في الدورة الجاية

    safeWeeks.sort((a, b) => (weekLoad[a] ?? 0) - (weekLoad[b] ?? 0))
    const min  = weekLoad[safeWeeks[0]] ?? 0
    const tied = safeWeeks.filter(s => (weekLoad[s] ?? 0) === min)
    const pick = tied[Math.floor(Math.random() * tied.length)]
    weekLoad[pick] = (weekLoad[pick] ?? 0) + 1

    // أضف أيام الإجازة المختارة لمجموعة التتبع (تؤثر على فحوصات الموظفين اللاحقين)
    for (let i = 0; i < 7; i++) {
      const d    = addDays(pick, i)
      const dDay = new Date(d + 'T00:00:00').getDay()
      if (dDay === 5 || dDay === 6) continue
      vacDays.add(`${emp.id}:${d}`)
    }

    added.push({ id: `auto-${emp.id}-${pick}`, employeeId: emp.id, weekStart: pick })
  }
  return added
}

// ── المولِّد الرئيسي ──────────────────────────────────────────────────────────
export function generateAISchedule(
  employees: Employee[],
  branches:  Branch[],
  config:    AIConfig,
): AIResult {
  const entries:    ScheduleInput[] = []
  const warnings:   AIWarning[]     = []
  const visitCounts                 = { ...config.visitCounts }
  const weekVisits: WeekVisitInfo[] = []
  const visitFirstDay               = new Map<string, string>() // empId → أول تاريخ فيزيت

  const brMap  = new Map(branches.map(b => [b.id, b]))
  const cfgMap = new Map(config.empConfigs.map(c => [c.employeeId, c]))

  // ضبط تتابع الأسابيع بالنسبة لمرجع أبريل 2026
  const weekOffset = calcWeekOffset(config.startDate)

  // الموظفون المنقولون / الموقفون
  const inactiveSet = new Set(config.inactiveEmployees ?? [])

  const eligible = employees.filter(e =>
    e.role !== 'Supervisor' &&
    (e.region ?? 'south') === 'south' &&
    !inactiveSet.has(e.id),
  )
  const agents  = eligible.filter(e => e.role === 'Agent')
  const seniors = eligible.filter(e => e.role === 'Senior')

  function getHome(emp: Employee): string {
    return cfgMap.get(emp.id)?.homeBranchId
      ?? DEFAULT_HOME_BRANCHES[emp.id]
      ?? emp.branchId
      ?? 'br-05'
  }

  function getShift(empId: string): ShiftType {
    return cfgMap.get(empId)?.shift ?? inferShift(empId)
  }

  // ── معالجة الإجازات ─────────────────────────────────────────────────────────
  let allVacations      = [...config.vacations]
  let autoVacationsAdded: VacationWeek[] = []

  if (config.autoVacation) {
    autoVacationsAdded = autoAssignVacations(
      agents, config.vacations, config.startDate, config.weeks,
      config.empConfigs, config.prevPeriodVacEmpIds,
    )
    allVacations       = [...allVacations, ...autoVacationsAdded]
  }

  const vacDays = new Set<string>() // "empId:date"

  for (const v of allVacations) {
    // الإجازة أحد → خميس (5 أيام، تتخطى جمعة + سبت)
    for (let i = 0; i < 7; i++) {
      const d    = addDays(v.weekStart, i)
      const dDay = dow(d)
      if (dDay === 5 || dDay === 6) continue // جمعة وسبت مش إجازة سنوية
      vacDays.add(`${v.employeeId}:${d}`)
      entries.push({
        employeeId: v.employeeId,
        date:       d,
        cellType:   'annual',
        note:       autoVacationsAdded.some(a => a.id === v.id)
          ? 'AI — إجازة سنوية (تلقائي)'
          : 'AI — إجازة سنوية',
      })
    }
  }

  // ── الفروع الجنوبية — ممنوع إرسال موظفيها للمنيا ─────────────────────────────
const SOUTH_HOMES = new Set(['br-03', 'br-02', 'br-01'])

// ── توزيع الفيزيت أسبوعياً ────────────────────────────────────────────────────
  // مجمع الفيزيت: كل الموظفين (عدا المخصصين) — حد أقصى MAX_VISITS_PER_PERIOD زيارة/دورة
  const MAX_VISITS_PER_PERIOD                     = 2
  const periodVisitCounts: Record<string, number> = {}

  const visitPool    = agents.filter(e => !DEDICATED_IDS.has(e.id))
  const weVisitPool  = visitPool.filter(e => classifyEmp(e) === 'WE')
  const ibsVisitPool = visitPool.filter(e => classifyEmp(e) === 'IBS')

  const weeklyVisitEmp = new Map<number, string>()

  for (let w = 0; w < config.weeks; w++) {
    const weekSun = addDays(config.startDate, w * 7)

    // ── وضع يدوي: استخدم الاختيار المحدد من الـ UI ──
    const manualId = config.visitMode === 'manual' ? config.manualVisits?.[w] : undefined
    if (manualId && visitPool.some(e => e.id === manualId)) {
      // تحقق أنه مش في إجازة هذا الأسبوع، ولم يتجاوز الحد الأقصى للزيارات
      const onVac = Array.from({ length: 5 }, (_, i) =>
        vacDays.has(`${manualId}:${addDays(weekSun, i)}`),
      ).some(Boolean)
      const limitOK = (periodVisitCounts[manualId] ?? 0) < MAX_VISITS_PER_PERIOD
      if (!onVac && limitOK) {
        weeklyVisitEmp.set(w, manualId)
        visitCounts[manualId]       = (visitCounts[manualId]       ?? 0) + 1
        periodVisitCounts[manualId] = (periodVisitCounts[manualId] ?? 0) + 1
        if (!visitFirstDay.has(manualId)) visitFirstDay.set(manualId, weekSun)
        continue
      }
      // تجاوز الحد أو في إجازة → نتجاهل الاختيار اليدوي ونكمل للتلقائي
    }

    // ── وضع تلقائي: WE:IBS = 2:1 ——  حد أقصى MAX_VISITS_PER_PERIOD زيارة/دورة ──
    const wantWE    = w % 3 !== 2
    const preferred = (wantWE && weVisitPool.length > 0) ? weVisitPool : ibsVisitPool
    const fallback  = (preferred === weVisitPool) ? ibsVisitPool : weVisitPool

    for (const pool of [preferred, fallback, visitPool]) {
      const avail = pool.filter(e => {
        // لا إجازة هذا الأسبوع
        for (let i = 0; i < 5; i++)
          if (vacDays.has(`${e.id}:${addDays(weekSun, i)}`)) return false
        // لم يتجاوز الحد الأقصى للزيارات في هذه الدورة
        if ((periodVisitCounts[e.id] ?? 0) >= MAX_VISITS_PER_PERIOD) return false
        return true
      })
      if (!avail.length) continue
      const minV = Math.min(...avail.map(e => visitCounts[e.id] ?? 0))
      const tied = avail.filter(e => (visitCounts[e.id] ?? 0) === minV)
      const pick = tied[Math.floor(Math.random() * tied.length)]
      weeklyVisitEmp.set(w, pick.id)
      visitCounts[pick.id]       = (visitCounts[pick.id]       ?? 0) + 1
      periodVisitCounts[pick.id] = (periodVisitCounts[pick.id] ?? 0) + 1
      if (!visitFirstDay.has(pick.id)) visitFirstDay.set(pick.id, weekSun)
      break
    }
  }

  // ── راحة جبرية: جمعة+سبت قبل وبعد الإجازة السنوية والزيارة ─────────────────
  // القاعدة: قبل الإجازة/الزيارة (أسبوع W-1): جمعة+سبت = راحة
  //          بعدها (أسبوع W نفسه):             جمعة+سبت = راحة
  //          ثم الشيفت يبدأ طبيعياً من الأحد التالي
  const forcedOffDays = new Set<string>() // "empId:date"

  // ─── نوعان من الراحة الإجبارية ───────────────────────────────────────────────
  // hardForcedOff  = جمعة+سبت بعد الإجازة/الزيارة → لا تُلغى حتى للتغطية الطارئة
  // forcedOffDays  = كل أيام الراحة (يشمل hardForcedOff + خميس/جمعة/سبت قبلها)
  //                  يمكن للتغطية الطارئة تجاوز أيام forcedOff غير الـ hard فقط
  const hardForcedOff = new Set<string>() // "empId:date" — راحة مطلقة بعد الإجازة/الزيارة

  // الإجازات السنوية
  for (const v of allVacations) {
    const ws = v.weekStart
    // قبل الإجازة (W-1): خميس+جمعة+سبت — راحة عادية (forcedOff فقط)
    forcedOffDays.add(`${v.employeeId}:${addDays(ws, -3)}`)
    forcedOffDays.add(`${v.employeeId}:${addDays(ws, -2)}`)
    forcedOffDays.add(`${v.employeeId}:${addDays(ws, -1)}`)
    // بعد الإجازة (W): جمعة+سبت — راحة مطلقة (hard)
    const fri = `${v.employeeId}:${addDays(ws, 5)}`
    const sat = `${v.employeeId}:${addDays(ws, 6)}`
    forcedOffDays.add(fri);  hardForcedOff.add(fri)
    forcedOffDays.add(sat);  hardForcedOff.add(sat)
  }

  // الزيارات الخارجية
  for (const [w, empId] of weeklyVisitEmp.entries()) {
    const ws = addDays(config.startDate, w * 7)
    // قبل الزيارة (W-1): خميس+جمعة+سبت — راحة عادية
    forcedOffDays.add(`${empId}:${addDays(ws, -3)}`)
    forcedOffDays.add(`${empId}:${addDays(ws, -2)}`)
    forcedOffDays.add(`${empId}:${addDays(ws, -1)}`)
    // بعد الزيارة (W): جمعة+سبت — راحة مطلقة (hard)
    const fri = `${empId}:${addDays(ws, 5)}`
    const sat = `${empId}:${addDays(ws, 6)}`
    forcedOffDays.add(fri);  hardForcedOff.add(fri)
    forcedOffDays.add(sat);  hardForcedOff.add(sat)
  }

  // ── الحلقة اليومية ───────────────────────────────────────────────────────────
  const startMonth = new Date(config.startDate + 'T00:00:00').getMonth()
  const totalDays  = config.weeks * 7

  // ── Pre-computation: توزيع الفروع أسبوعياً ──────────────────────────────────
  // كل موظف يحصل على فرع واحد لكل أسبوع — لا تغيير في منتصف الأسبوع
  // نشغّل مرتين لكل أسبوع: مرة لشيفت A ومرة لشيفت B (يغطيان أيام مختلفة)

  // ── Pre-computation 0: بدلاء الفروع الصغيرة (محسوب أولاً لإخراجهم من الشيفت) ──
  // عندما يكون الموظف المخصص في إجازة → يُختار بديل IBS أقرب جغرافياً
  // البديل يشتغل Sat-Thu في الفرع الصغير ويُخرَج من توزيع الشيفت كلياً هذا الأسبوع

  const weeklySmallSub    = new Map<number, Map<string, string>>() // W → brId → subEmpId
  const weeklySmallSubIds = new Map<number, Set<string>>()         // W → Set<empId>

  for (let W = 0; W < config.weeks; W++) {
    const weekSun = addDays(config.startDate, W * 7)
    const subMap  = new Map<string, string>()
    const subIds  = new Set<string>()

    const isVacAllWeek = (id: string) => {
      for (let i = 0; i < 7; i++)
        if (vacDays.has(`${id}:${addDays(weekSun, i)}`)) return true
      return false
    }

    for (const [dedId, brId] of Object.entries(DEDICATED_MAP)) {
      if (!isVacAllWeek(dedId)) continue // الموظف حاضر، لا حاجة لبديل

      // الشيفت الثقيل في الأسبوع السابق (W-1):
      // إذا كان (W-1+weekOffset) زوجياً → B ثقيل ← نفضل A كبديل (خميس وجمعة راحة)
      // إذا كان فردياً → A ثقيل ← نفضل B
      const prevParity    = W > 0 ? (W - 1 + weekOffset) % 2 : -1
      const heavyInPrev: ShiftType | null =
        prevParity < 0 ? null : prevParity === 0 ? 'B' : 'A'

      const candidates = agents.filter(e =>
        classifyEmp(e) === 'IBS'          &&
        !DEDICATED_IDS.has(e.id)          &&
        !SMALL_BRANCHES.has(getHome(e))   &&
        !subIds.has(e.id)                 &&
        !isVacAllWeek(e.id)               &&
        Math.abs(geoIdx(getHome(e)) - geoIdx(brId)) <= getMaxGeoDist(getHome(e)),
      ).sort((a, b) => {
        // أولاً: فضّل من كان على الشيفت الخفيف في الأسبوع السابق (خميس+جمعة راحة)
        if (heavyInPrev) {
          const aLight = getShift(a.id) !== heavyInPrev ? 0 : 1
          const bLight = getShift(b.id) !== heavyInPrev ? 0 : 1
          if (aLight !== bLight) return aLight - bLight
        }
        // ثانياً: أقرب جغرافياً
        return (
          Math.abs(geoIdx(getHome(a)) - geoIdx(brId)) -
          Math.abs(geoIdx(getHome(b)) - geoIdx(brId))
        )
      })

      if (candidates.length > 0) {
        subMap.set(brId, candidates[0].id)
        subIds.add(candidates[0].id)
      }
    }

    weeklySmallSub.set(W, subMap)
    weeklySmallSubIds.set(W, subIds)
  }

  // ── Pre-computation 1: توزيع الفروع أسبوعياً (شيفت A و B منفصلَين) ────────────
  const weeklyAssignA = new Map<number, Map<string, string>>() // weekNum → empId → branchId|'visit'
  const weeklyAssignB = new Map<number, Map<string, string>>()

  function buildWeekAssignment(W: number, shift: ShiftType): Map<string, string> {
    const weekSun   = addDays(config.startDate, W * 7)
    const weekMonth = new Date(weekSun + 'T00:00:00').getMonth()
    const monthOff  = (weekMonth - startMonth + 12) % 12
    const vId       = weeklyVisitEmp.get(W)

    const isVacWeek = (id: string): boolean => {
      for (let i = 0; i < 7; i++)
        if (vacDays.has(`${id}:${addDays(weekSun, i)}`)) return true
      return false
    }

    const result = new Map<string, string>()
    const used   = new Set<string>()

    // فيزيت — إن كان نفس الشيفت
    if (vId && getShift(vId) === shift && !isVacWeek(vId)) {
      result.set(vId, 'visit'); used.add(vId)
    }

    // مجمع الموظفين المتاحين لهذا الشيفت هذا الأسبوع
    // (يُستثنى بدلاء الفروع الصغيرة — هم في مهمة أسبوعية خارج الشيفت)
    const pool = agents.filter(e =>
      getShift(e.id) === shift          &&
      !DEDICATED_IDS.has(e.id)          &&
      e.id !== vId                      &&
      !isVacWeek(e.id)                  &&
      !weeklySmallSubIds.get(W)?.has(e.id),
    )

    const availE = (id: string) => !used.has(id) && pool.some(e => e.id === id)
    const pickE  = (empId: string, brId: string) => { result.set(empId, brId); used.add(empId) }

    // أولوية موظف تجاه فرع معيَّن (0 = أعلى أولوية، 999 = غير محدد)
    const empPriIdx = (empId: string, brId: string): number => {
      const list = cfgMap.get(empId)?.branchPriorities ?? []
      const i    = list.indexOf(brId)
      return i >= 0 ? i : 999
    }

    // sort مُدمَج: أولوية أولاً، ثم مسافة جغرافية
    const byPriThenDist = (brId: string) =>
      (a: Employee, b: Employee) => {
        const pd = empPriIdx(a.id, brId) - empPriIdx(b.id, brId)
        if (pd !== 0) return pd
        return (
          Math.abs(geoIdx(getHome(a)) - geoIdx(brId)) -
          Math.abs(geoIdx(getHome(b)) - geoIdx(brId))
        )
      }

    // دير مواس (br-02) + المنيا الجديدة (br-06): موظف واحد لكل
    for (const brId of ['br-02', 'br-06'] as const) {
      const fromHome = rotatePriority(
        pool.filter(e => getHome(e) === brId && availE(e.id)),
        monthOff,
      )
      if (fromHome.length > 0) { pickE(fromHome[0].id, brId); continue }

      // تعويض: أولوية + مسافة جغرافية
      const nearest = pool
        .filter(e =>
          availE(e.id) &&
          Math.abs(geoIdx(getHome(e)) - geoIdx(brId)) <= getMaxGeoDist(getHome(e)),
        )
        .sort(byPriThenDist(brId))
      if (nearest.length > 0) pickE(nearest[0].id, brId)
    }

    // ملوي (br-01) + أبوقرقاص (br-04): موظفان لكل
    for (const brId of ['br-01', 'br-04'] as const) {
      const fromHome = rotatePriority(
        pool.filter(e => getHome(e) === brId && availE(e.id)),
        monthOff,
      )
      let placed = 0
      for (const emp of fromHome) {
        if (placed >= 2) break
        pickE(emp.id, brId); placed++
      }
      if (placed < 2) {
        const nearest = pool
          .filter(e =>
            availE(e.id) &&
            !SMALL_BRANCHES.has(getHome(e)) &&
            Math.abs(geoIdx(getHome(e)) - geoIdx(brId)) <= getMaxGeoDist(getHome(e)),
          )
          .sort(byPriThenDist(brId))
        for (const emp of nearest) {
          if (placed >= 2) break
          pickE(emp.id, brId); placed++
        }
      }
    }

    // ── حساب الطاقة الاستيعابية المتبقية لكل فرع ─────────────────────────────────
    // الحد الأقصى: br-02 و br-06 = 1 موظف، br-01 و br-04 = 2 موظفين، br-05 = ∞
    const BRANCH_CAP: Partial<Record<string, number>> = {
      'br-02': 1, 'br-06': 1, 'br-01': 2, 'br-04': 2,
    }
    const brCount = new Map<string, number>()
    for (const [, br] of result.entries()) {
      if (br !== 'visit') brCount.set(br, (brCount.get(br) ?? 0) + 1)
    }
    const notFull = (br: string): boolean => {
      const cap = BRANCH_CAP[br]
      return cap === undefined || (brCount.get(br) ?? 0) < cap
    }
    const occupy = (br: string) => brCount.set(br, (brCount.get(br) ?? 0) + 1)

    // ── الباقون: أولويات شخصية → جغرافي شمالاً → الاحتياطي ──────────────────────
    // الفائض يتحرك من الجنوب للشمال (تصاعد الـ geo index)
    const MAIN_FALLBACK = ['br-02', 'br-01', 'br-04', 'br-05', 'br-06'] as const
    for (const emp of pool) {
      if (!availE(emp.id)) continue
      const homePos = geoIdx(getHome(emp))
      const maxDist = getMaxGeoDist(getHome(emp))
      const priList = cfgMap.get(emp.id)?.branchPriorities ?? []

      // 1. جرب قائمة الأولويات الشخصية (ضمن النطاق وبه سعة)
      let target: string | undefined
      for (const priBr of priList) {
        if (
          Math.abs(geoIdx(priBr) - homePos) <= maxDist &&
          notFull(priBr)
        ) { target = priBr; break }
      }

      // 2. لا أولوية → المنيا إن كانت ضمن النطاق
      //    ممنوع: موظفو دلجا/دير مواس/ملوي لا يذهبون للمنيا أبداً
      if (
        !target &&
        !SOUTH_HOMES.has(getHome(emp)) &&
        Math.abs(geoIdx('br-05') - homePos) <= maxDist &&
        notFull('br-05')
      ) {
        target = 'br-05'
      }

      // 3. المنيا بعيدة (دير مواس/ملوي) → أقرب شمالاً ضمن النطاق
      //    موظفو دلجا/دير مواس/ملوي ممنوع إرسالهم للمنيا
      if (!target) {
        const northFirst = [...MAIN_FALLBACK]
          .filter(br =>
            Math.abs(geoIdx(br) - homePos) <= maxDist &&
            notFull(br) &&
            !(br === 'br-05' && SOUTH_HOMES.has(getHome(emp))),
          )
          .sort((a, b) => {
            // تصاعد نحو الشمال (geo index أكبر = أشمل): فضّل geoIdx أعلى
            const distA = geoIdx(a) - homePos
            const distB = geoIdx(b) - homePos
            // كلاهما شمال: الأقرب أولاً
            if (distA >= 0 && distB >= 0) return distA - distB
            // كلاهما جنوب: الأقرب أولاً
            if (distA < 0 && distB < 0) return distB - distA
            // أحدهما شمال: الشمال أولاً
            return distA >= 0 ? -1 : 1
          })
        target = northFirst[0]
      }

      // 4. احتياطي نهائي: الفرع الأصلي حتى لو ممتلئ (منع الخلو التام)
      result.set(emp.id, target ?? getHome(emp))
      if (target) occupy(target)
    }

    return result
  }

  for (let W = 0; W < config.weeks; W++) {
    weeklyAssignA.set(W, buildWeekAssignment(W, 'A'))
    weeklyAssignB.set(W, buildWeekAssignment(W, 'B'))
  }

  // ─────────────────────────────────────────────────────────────────────────────

  for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
    const date    = addDays(config.startDate, dayIdx)
    const d       = dow(date)
    const weekNum = Math.floor(dayIdx / 7)

    const usedToday = new Set<string>()

    function push(empId: string, entry: ScheduleInput) {
      entries.push(entry)
      usedToday.add(empId)
    }

    const isVac  = (id: string) => vacDays.has(`${id}:${date}`)
    const avail  = (id: string) => !usedToday.has(id) && !isVac(id)

    // ══ سينيورز — خارج الحساب ══════════════════════════════════════════════════

    const curMonth   = new Date(date + 'T00:00:00').getMonth()
    const monthIdx   = ((curMonth - startMonth + 12) % 12) % 2

    // سينيور ملوي (emp-15): أحد–خميس بلا شيفت، جمعة+سبت = راحة
    if (avail(SENIOR_MALLAWY)) {
      if (SENIOR_MALLAWY_DAYS.has(d)) {
        push(SENIOR_MALLAWY, {
          employeeId: SENIOR_MALLAWY, branchId: 'br-01', date,
          cellType: 'branch', startTime: '09:00', endTime: d === 5 ? '16:00' : '21:00',
          note: 'AI — سينيور ملوي',
        })
      } else {
        push(SENIOR_MALLAWY, { employeeId: SENIOR_MALLAWY, date, cellType: 'off', note: 'راحة' })
      }
    }

    // سينيورز المنيا — شيفت B (emp-14, emp-13): دوران شهري للفرع
    const [senB_05, senB_06] = monthIdx === 0
      ? [SENIORS_SHIFT_B[0], SENIORS_SHIFT_B[1]]
      : [SENIORS_SHIFT_B[1], SENIORS_SHIFT_B[0]]
    // سينيورز المنيا — شيفت A (emp-17, emp-16): دوران شهري للفرع
    const [senA_05, senA_06] = monthIdx === 0
      ? [SENIORS_SHIFT_A[0], SENIORS_SHIFT_A[1]]
      : [SENIORS_SHIFT_A[1], SENIORS_SHIFT_A[0]]

    for (const [senId, brId] of [
      [senB_05, 'br-05'], [senB_06, 'br-06'],
      [senA_05, 'br-05'], [senA_06, 'br-06'],
    ] as [string, string][]) {
      if (!avail(senId)) continue
      if (!isWorkDay(getShift(senId), weekNum + weekOffset, d)) {
        push(senId, { employeeId: senId, date, cellType: 'off', note: 'راحة' })
      } else {
        const senEndTime = d === 5 ? '16:00' : '21:00'
        push(senId, {
          employeeId: senId, branchId: brId, date,
          cellType: 'branch', startTime: '09:00', endTime: senEndTime,
          note: `AI — سينيور ${brId === 'br-05' ? 'المنيا' : 'المنيا الجديدة'}`,
        })
      }
    }

    // ══ الخطوة 1: الفروع الصغيرة ═══════════════════════════════════════════════

    for (const brId of ['br-03', 'br-07', 'br-08'] as const) {
      const dedId = BRANCH_DEDICATED[brId]

      if (d === 5) {
        // جمعة → الموظف المخصص يأخذ إجازة
        if (dedId && avail(dedId))
          push(dedId, { employeeId: dedId, date, cellType: 'off', note: 'راحة جمعة' })
        continue
      }

      if (dedId && avail(dedId)) {
        // الموظف المخصص حاضر
        push(dedId, {
          employeeId: dedId, branchId: brId, date,
          cellType: 'branch', startTime: '09:00', endTime: '16:00',
          note: 'AI — فرع صغير',
        })
      } else {
        // الموظف في إجازة → البديل الأسبوعي المُحسَب مسبقاً سيُعالَج في حلقة الوكلاء
        const subId = weeklySmallSub.get(weekNum)?.get(brId)
        if (!subId) {
          const br = brMap.get(brId)
          warnings.push({ date, branchId: brId, branchNameAr: br?.storeNameAr ?? branchNameById(brId), need: 1, got: 0 })
        }
        // إن وُجد subId → سيُضاف في الحلقة التالية (حلقة الوكلاء)
      }
    }

    // ══ الوكلاء: توزيع من الجدول الأسبوعي المُحسوب مسبقاً ══════════════════════
    // كل موظف لديه فرع واحد لكل أسبوع — لا تغيير في منتصف الأسبوع
    // الجمعة = 7 ساعات (09:00–16:00) ، بقية الأيام = 12 ساعة (09:00–21:00)

    for (const agent of agents) {
      if (!avail(agent.id)) continue
      if (DEDICATED_IDS.has(agent.id)) continue // الفروع الصغيرة تُدار في الخطوة 1

      // هل هذا الموظف بديل فرع صغير هذا الأسبوع؟
      // البديل يشتغل Sat-Thu في الفرع الصغير بغض النظر عن شيفته
      // ══ أولوية 1: فيزيت — يتخطى كل القيود (شيفت، راحة، forcedOff) ══════════════
      // موظف الفيزيت يشتغل أحد–خميس كامل بدون استثناء
      if (weeklyVisitEmp.get(weekNum) === agent.id) {
        if (d <= 4) {
          push(agent.id, {
            employeeId: agent.id, date,
            cellType: 'visit', startTime: '09:00', endTime: '17:00',
            note: 'AI — زيارة خارجية',
          })
        } else {
          push(agent.id, { employeeId: agent.id, date, cellType: 'off', note: 'راحة' })
        }
        continue
      }

      // ══ أولوية 2: بديل فرع صغير ══════════════════════════════════════════════
      const smallSubEntry = weeklySmallSub.get(weekNum)
      const smallSubBrId  = smallSubEntry
        ? [...smallSubEntry.entries()].find(([, sid]) => sid === agent.id)?.[0]
        : undefined

      if (smallSubBrId) {
        if (d === 5) {
          push(agent.id, { employeeId: agent.id, date, cellType: 'off', note: 'راحة جمعة' })
        } else {
          push(agent.id, {
            employeeId: agent.id, branchId: smallSubBrId, date,
            cellType: 'branch', startTime: '09:00', endTime: '16:00',
            note: 'AI — فرع صغير (بديل)',
          })
        }
        continue
      }

      // ══ أولوية 3: أحد العودة بعد إجازة أو زيارة ════════════════════════════
      // لو الأسبوع السابق كان إجازة أو زيارة، والأحد ده مش يوم عمله الطبيعي
      // (شيفت خفيف: سبت+ثلاثاء+أربعاء) → يشتغل الأحد في فرعه 9→5
      // يشمل الأسبوع 0 (أول أسبوع من الجدول الجديد) باستخدام سياق الجدول السابق
      if (d === 0) {
        let hadVacPrev   = false
        let hadVisitPrev = false

        if (weekNum > 0) {
          // داخل نفس الجدول — تحقق من الأسبوع السابق
          const prevWeekSun = addDays(config.startDate, (weekNum - 1) * 7)
          hadVacPrev   = allVacations.some(v => v.employeeId === agent.id && v.weekStart === prevWeekSun)
          hadVisitPrev = weeklyVisitEmp.get(weekNum - 1) === agent.id
        } else {
          // أسبوع 0 — استخدم سياق الجدول السابق المحفوظ
          hadVacPrev   = (config.prevPeriodVacEmpIds ?? []).includes(agent.id)
          hadVisitPrev = config.prevPeriodVisitEmpId === agent.id
        }

        if (hadVacPrev || hadVisitPrev) {
          const shift = getShift(agent.id)
          if (!isWorkDay(shift, weekNum + weekOffset, 0)) {
            // الأحد ليس يوم عمله (شيفت خفيف) → يشتغل 9–5 في فرعه الأسبوعي
            const weekMap  = shift === 'A' ? weeklyAssignA.get(weekNum) : weeklyAssignB.get(weekNum)
            let returnBrId = weekMap?.get(agent.id) ?? getHome(agent)
            // أمان: لا يذهب لفرع غير متاح (visit/Minya لموظفي الجنوب)
            if (returnBrId === 'visit' || (returnBrId === 'br-05' && SOUTH_HOMES.has(getHome(agent)))) {
              returnBrId = getHome(agent)
            }
            push(agent.id, {
              employeeId: agent.id, branchId: returnBrId, date,
              cellType: 'branch', startTime: '09:00', endTime: '17:00',
              note: 'AI — أحد عودة بعد إجازة (9→5)',
            })
            continue
          }
          // إذا كان الأحد يوم عمله (شيفت ثقيل) → يكمل طبيعياً بدون استثناء
        }
      }

      // ── راحة جبرية: خميس+جمعة+سبت قبل/بعد إجازة أو زيارة ──────────────────
      if (forcedOffDays.has(`${agent.id}:${date}`)) {
        push(agent.id, { employeeId: agent.id, date, cellType: 'off', note: 'راحة (إجازة/زيارة)' })
        continue
      }

      const shift    = getShift(agent.id)
      const weekMap  = shift === 'A' ? weeklyAssignA.get(weekNum) : weeklyAssignB.get(weekNum)
      const assigned = weekMap?.get(agent.id)

      if (!isWorkDay(shift, weekNum + weekOffset, d)) {
        // يوم راحة لهذا الشيفت هذا الأسبوع
        push(agent.id, { employeeId: agent.id, date, cellType: 'off', note: 'راحة' })
      } else {
        // يوم عمل — الفرع المُعيَّن للأسبوع
        // احتياطي: المنيا — إلا لموظفي الجنوب (دلجا/دير مواس/ملوي) → فرعهم الأصلي
        const branchId = assigned && assigned !== 'br-05'
          ? assigned
          : SOUTH_HOMES.has(getHome(agent))
            ? getHome(agent)
            : assigned ?? 'br-05'
        const endTime  = d === 5 ? '16:00' : '21:00' // جمعة 7 ساعات
        push(agent.id, {
          employeeId: agent.id, branchId, date,
          cellType: 'branch', startTime: '09:00', endTime,
          note: `AI — شيفت ${shift}`,
        })
      }
    }

    // ══ احتياطي: راحة لأي سينيور لم يُعالَج بعد ══════════════════════════════
    // (يُغطي حالات الإجازات والسينيورز خارج القوائم المعتادة)
    for (const sen of seniors) {
      if (usedToday.has(sen.id) || isVac(sen.id)) continue
      entries.push({ employeeId: sen.id, date, cellType: 'off', note: 'راحة' })
    }
  }

  // ── Post-processing: تغطية طارئة — أولوية الفرع على الإجازة ─────────────────
  // القاعدة: ممنوع يبقى فرع بدون موظف مهما كان الظروف
  // إذا كان فرع فاضياً في يوم ما، نأخذ أقرب موظف متاح (ولو في إجازة أو راحة قسرية)
  // الشرط: لازم يكون يوم عمله الطبيعي بحسب الشيفت، وضمن النطاق الجغرافي

  const BRANCHES_WITH_MIN: Array<{ brId: string; need: number }> = [
    { brId: 'br-02', need: 1 },
    { brId: 'br-06', need: 1 },
    { brId: 'br-01', need: 2 },
    { brId: 'br-04', need: 2 },
  ]

  for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
    const date    = addDays(config.startDate, dayIdx)
    const d       = dow(date)
    const weekNum = Math.floor(dayIdx / 7)

    for (const { brId, need } of BRANCHES_WITH_MIN) {
      const got = entries.filter(e =>
        e.date === date && e.branchId === brId && e.cellType === 'branch' &&
        agents.some(a => a.id === e.employeeId),
      ).length

      if (got >= need) continue // مكتمل ✓

      const shortfall = need - got
      const smallSubSet = weeklySmallSub.get(weekNum)
      const smallSubIds = smallSubSet ? new Set(smallSubSet.values()) : new Set<string>()

      // البحث عن مرشحين: موظف يوم عمله هذا اليوم لكن لديه مدخل 'off' فقط
      // قواعد صارمة:
      //   ✗ موظف في إجازة سنوية (vacDays) → ممنوع تحريكه مطلقاً
      //   ✗ موظف في زيارة خارجية هذا الأسبوع (أحد–خميس) → ممنوع تحريكه
      //   ✗ راحة جمعة+سبت بعد الإجازة/الزيارة (hardForcedOff) → ممنوع إلغاؤها
      //   ✓ يجوز إلغاء راحة ما قبل الإجازة (خميس/جمعة/سبت) إذا كان الفرع فارغاً
      const candidates = agents
        .filter(emp => {
          if (DEDICATED_IDS.has(emp.id)) return false
          if (smallSubIds.has(emp.id))   return false // بديل فرع صغير لا يتحرك
          // ✗ الموظف في إجازة سنوية هذا اليوم — لا يجوز مطلقاً
          if (vacDays.has(`${emp.id}:${date}`)) return false
          // ✗ الموظف في زيارة خارجية هذا الأسبوع (أحد–خميس) — لا يجوز مطلقاً
          if (weeklyVisitEmp.get(weekNum) === emp.id && d <= 4) return false
          // ✗ لا يجوز إلغاء راحة ما بعد الإجازة/الزيارة (جمعة+سبت بعدها) — hard rule
          if (hardForcedOff.has(`${emp.id}:${date}`)) return false
          const shift = getShift(emp.id)
          // لازم يكون يوم عمله الطبيعي
          if (!isWorkDay(shift, weekNum + weekOffset, d)) return false
          // لازم ضمن النطاق الجغرافي للفرع المطلوب
          if (Math.abs(geoIdx(getHome(emp)) - geoIdx(brId)) > getMaxGeoDist(getHome(emp))) return false
          // لازم مش بيشتغل في فرع آخر نفس اليوم
          if (entries.some(e => e.date === date && e.employeeId === emp.id && e.cellType === 'branch')) return false
          // لازم عنده مدخل 'off' فقط (راحة قابلة للإلغاء للتغطية الطارئة)
          // ملاحظة: 'annual' مُستبعدة بواسطة vacDays أعلاه — لا نقبل تحريك موظف في إجازة
          return entries.some(e =>
            e.date === date && e.employeeId === emp.id &&
            e.cellType === 'off',
          )
        })
        .sort((a, b) => {
          // الأولوية: موظف الفرع نفسه أولاً، ثم الأقرب جغرافياً
          const aHome = getHome(a) === brId ? 0 : 1
          const bHome = getHome(b) === brId ? 0 : 1
          if (aHome !== bHome) return aHome - bHome
          return (
            Math.abs(geoIdx(getHome(a)) - geoIdx(brId)) -
            Math.abs(geoIdx(getHome(b)) - geoIdx(brId))
          )
        })

      for (let i = 0; i < shortfall && i < candidates.length; i++) {
        const emp     = candidates[i]
        const endTime = d === 5 ? '16:00' : '21:00'

        // احذف مدخل الراحة لهذا اليوم (off فقط — annual محمية ولا تُحذف)
        const idx = entries.findIndex(e =>
          e.date === date && e.employeeId === emp.id &&
          e.cellType === 'off',
        )
        if (idx >= 0) entries.splice(idx, 1)

        // أضف مدخل فرع بدلاً منه
        entries.push({
          employeeId: emp.id,
          branchId:   brId,
          date,
          cellType:   'branch',
          startTime:  '09:00',
          endTime,
          note:       'AI — تغطية طارئة (أولوية الفرع)',
        })
      }
    }
  }

  // ── حساب التحذيرات — بعد الـ post-processing ─────────────────────────────────
  for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
    const date = addDays(config.startDate, dayIdx)
    for (const [brId, need] of [['br-02', 1], ['br-06', 1], ['br-01', 2], ['br-04', 2]] as const) {
      const got = entries.filter(e =>
        e.date === date && e.branchId === brId && e.cellType === 'branch' &&
        agents.some(a => a.id === e.employeeId),
      ).length
      if (got < need) {
        const br = brMap.get(brId)
        warnings.push({ date, branchId: brId, branchNameAr: br?.storeNameAr ?? branchNameById(brId), need, got })
      }
    }
  }

  // ── ملخص الفيزيت ─────────────────────────────────────────────────────────────
  for (const [empId, firstDate] of visitFirstDay.entries()) {
    const emp = employees.find(e => e.id === empId)
    if (emp) weekVisits.push({ weekStart: firstDate, employee: emp, empType: classifyEmp(emp) })
  }

  // ── مدخلات رجعية: راحة ما قبل البداية (للاستمرارية مع الجدول السابق) ─────────
  // تُحسَب فقط عند وجود سياق جدول سابق متتالٍ
  // تُضاف لأيام الخميس+الجمعة+السبت قبل startDate لموظفي إجازة/زيارة أسبوع 0
  // عند التطبيق ستُستبدل مدخلات الجدول القديم لتلك الأيام بمدخلات الراحة هذه
  const retroactiveEntries: ScheduleInput[] = []
  const hasPrevContext = !!(config.prevPeriodVisitEmpId || (config.prevPeriodVacEmpIds ?? []).length)

  if (hasPrevContext) {
    // موظفو الإجازة في الأسبوع 0
    const week0VacEmps = allVacations
      .filter(v => v.weekStart === config.startDate)
      .map(v => v.employeeId)
    // موظف الفيزيت في الأسبوع 0
    const week0VisitEmp = weeklyVisitEmp.get(0)
    const preBoundaryEmps = new Set([
      ...week0VacEmps,
      ...(week0VisitEmp ? [week0VisitEmp] : []),
    ])

    for (const empId of preBoundaryEmps) {
      for (const offset of [-3, -2, -1]) { // خميس(-3)، جمعة(-2)، سبت(-1)
        retroactiveEntries.push({
          employeeId: empId,
          date:       addDays(config.startDate, offset),
          cellType:   'off',
          note:       'AI — راحة قبل إجازة/زيارة (استمرارية)',
        })
      }
    }
  }

  return { entries, retroactiveEntries, warnings, visitCounts, weekVisits, autoVacationsAdded }
}
