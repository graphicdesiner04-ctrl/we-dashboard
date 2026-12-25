// ── Who is still in the team ──────────────────────────────────────────────
// People who leave stay in the employee list with a leaving date, so older
// schedules and records keep their names. Current lists skip them.
import type { Employee, LeaveReason } from '@/types/hr'
import { todayISO } from '@/lib/dates'

export const LEAVE_REASONS: Record<LeaveReason, string> = {
  resigned:    'استقال',
  transferred: 'اتنقل',
  unknown:     'خرج من الجدول، السبب مش مسجل',
}

/** `leftOn` is the first day out of the team. */
export function hasLeft(emp: Employee, onDate: string = todayISO()): boolean {
  return !!emp.leftOn && emp.leftOn <= onDate
}

/** Options for an employee picker: the current team plus whoever is already picked. */
export function pickable(employees: Employee[], selectedId?: string): Employee[] {
  return employees.filter(e => !hasLeft(e) || e.id === selectedId)
}
