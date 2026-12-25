// ── 6-day branch rule ─────────────────────────────────────────────────────
// Every two weeks worked in a 6-day branch earn one compensation Friday.
// Single source for the rule: the schedule page, its badge and its analytics
// all read it from here.
import type { ScheduleEntry } from '@/types/hr'
import { toISODate } from '@/lib/dates'

export const SIX_DAY_BRANCHES = new Set(['br-03', 'br-07', 'br-08'])

const NOTE_MARK = 'قانون 6 أيام'

export type CompProposal = {
  employeeId:    string
  month:         string   // 'YYYY-MM'
  weeksWorked:   number
  compEarned:    number
  fridays:       string[]
  primaryBranch: string
}

export function compNote(month: string): string {
  const label = new Date(month + '-01T00:00:00')
    .toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })
  return `تعويض الجمعة - ${NOTE_MARK} (${label})`
}

export function isCompRecord(r: { note?: string }): boolean {
  return (r.note ?? '').includes(NOTE_MARK)
}

/** Stable id, so a compensation day the user deletes is not added again. */
export function compRecordId(employeeId: string, date: string): string {
  return `wdo-comp-${employeeId}-${date}`
}

function isoWeekKey(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const thu = new Date(d)
  thu.setDate(d.getDate() + (4 - (d.getDay() || 7)))
  const yr = thu.getFullYear()
  const jan1 = new Date(yr, 0, 1)
  const wk = Math.ceil((Math.round((thu.getTime() - jan1.getTime()) / 86400000) + 1) / 7)
  return `${yr}-W${String(wk).padStart(2, '0')}`
}

function fridaysInMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number)
  const out: string[] = []
  const d = new Date(y, m - 1, 1)
  while (d.getMonth() === m - 1) {
    if (d.getDay() === 5) out.push(toISODate(d))
    d.setDate(d.getDate() + 1)
  }
  return out
}

export function getCompProposals(entries: ScheduleEntry[]): CompProposal[] {
  const groups = new Map<string, { employeeId: string; month: string; weeks: Set<string>; primaryBranch: string }>()
  for (const e of entries) {
    if (!e.branchId || !SIX_DAY_BRANCHES.has(e.branchId)) continue
    // The compensation days themselves must not earn more compensation.
    if (e.id.startsWith('sync-wdo-')) continue
    const ct = e.cellType ?? 'branch'
    if (ct !== 'branch' && ct !== 'visit' && ct !== 'swap') continue
    const month = e.date.slice(0, 7)
    const key = `${e.employeeId}|${month}`
    const g = groups.get(key) ?? { employeeId: e.employeeId, month, weeks: new Set<string>(), primaryBranch: e.branchId }
    g.weeks.add(isoWeekKey(e.date))
    groups.set(key, g)
  }
  const out: CompProposal[] = []
  for (const g of groups.values()) {
    const compEarned = Math.floor(g.weeks.size / 2)
    if (compEarned === 0) continue
    out.push({
      employeeId: g.employeeId, month: g.month, weeksWorked: g.weeks.size, compEarned,
      fridays: fridaysInMonth(g.month).slice(0, compEarned), primaryBranch: g.primaryBranch,
    })
  }
  return out.sort((a, b) => b.month.localeCompare(a.month))
}
