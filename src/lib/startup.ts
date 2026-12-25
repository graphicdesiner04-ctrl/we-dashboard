// ── Startup migrations ────────────────────────────────────────────────────
// Targeted, one-time repairs of data already saved in the browser.
// Never wipe anything here (see the note in storage.ts).
import { EMPLOYEES, NORTH_EMPLOYEES } from '@/data/seedData'
import type { ScheduleEntry, WorkingDayOffRecord } from '@/types/hr'
import { storage } from '@/lib/storage'
import { shiftDate } from '@/lib/dates'
import { isCompRecord, compRecordId } from '@/lib/compFridays'
import { loadAllEmployees, loadAllBranches } from '@/lib/regionHelpers'

function once(flag: string, run: () => void) {
  if (storage.get(flag, false)) return
  run()
  storage.set(flag, true)
}

/**
 * Employees and branches: keep what the browser has and add missing built-in
 * rows. Never replace a saved row with a built-in one: the built-in rows carry
 * no contact details, so that would lose them.
 */
export function prepareEmployeesAndBranches() {
  storage.set('employees', loadAllEmployees())
  // Joining / leaving dates read from the 2026–2027 schedules, for lists saved
  // before these fields existed. A date the user already set is kept.
  once('employee-roster-2026-v2', () => {
    const seeds = new Map(EMPLOYEES.map(e => [e.id, e]))
    storage.set('employees', loadAllEmployees().map(e => {
      const s = seeds.get(e.id)
      if (!s) return e
      const next = { ...e }
      if (s.joinedOn && !e.joinedOn) next.joinedOn = s.joinedOn
      if (s.leftOn && (!e.leftOn || e.leftReason === 'unknown')) { next.leftOn = s.leftOn; next.leftReason = s.leftReason }
      return next
    }))
  })
  // Assem moved to North as a new row; copy his saved details to it.
  once('moved-employee-details-v1', () => {
    const list = loadAllEmployees()
    const from = list.find(e => e.id === 'emp-19')
    if (!from?.email) return
    storage.set('employees', list.map(e => e.id !== 'emp-n26' || e.email ? e : {
      ...e, user: from.user, domainName: from.domainName, email: from.email, mobile: from.mobile,
      nationalId: from.nationalId, operatorAccount: from.operatorAccount, dsPortalName: from.dsPortalName,
    }))
  })
  storage.set('branches', loadAllBranches())
}

/**
 * Switching region outside the schedule page used to copy one region's whole
 * schedule into the other's storage. Take the misplaced cells out; the missing
 * built-in ones are merged back when the schedule loads.
 */
export function repairMixedRegions() {
  once('schedule-region-repair-v1', () => {
    const north = new Set(NORTH_EMPLOYEES.map(e => e.id))
    const south = new Set(EMPLOYEES.map(e => e.id))
    const clean = (key: string, foreign: Set<string>) => {
      const raw = storage.get<ScheduleEntry[] | null>(key, null)
      if (!Array.isArray(raw)) return
      const kept = raw.filter(e => !foreign.has(e.employeeId))
      if (kept.length !== raw.length) storage.set(key, kept)
    }
    clean('schedule-entries', north)
    clean('north-schedule-entries', south)
  })
}

/**
 * Automatic compensation Fridays were saved one day early (Thursday) because of
 * the UTC date bug. Move them to the Friday and give them a stable id.
 */
export function repairCompFridays() {
  once('comp-fridays-repair-v1', () => {
    const raw = storage.get<WorkingDayOffRecord[] | null>('wdo-records', null)
    if (!Array.isArray(raw)) return
    const seen = new Set<string>()
    const fixed: WorkingDayOffRecord[] = []
    for (const r of raw) {
      if (!isCompRecord(r)) { fixed.push(r); continue }
      const isThursday = new Date(r.date + 'T00:00:00').getDay() === 4
      const date = isThursday ? shiftDate(r.date, 1) : r.date
      const id   = compRecordId(r.employeeId, date)
      if (seen.has(id)) continue
      seen.add(id)
      fixed.push({ ...r, id, date })
    }
    storage.set('wdo-records', fixed)
  })
}
