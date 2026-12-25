import { todayISO } from '@/lib/dates'
import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import type { Employee, Branch, ScheduleEntry, ScheduleAlert, ScheduleCellType, Region } from '@/types/hr'
import { NORTH_Q1_ENTRIES } from '@/data/northScheduleQ1'
import { NORTH_Q2_ENTRIES } from '@/data/northScheduleQ2'
import { SOUTH_SCHEDULE_2026 } from '@/data/southSchedule2026'
import { SOUTH_SCHEDULE_2027 } from '@/data/southSchedule2027'
import { storage } from '@/lib/storage'
import { loadAllEmployees, loadAllBranches } from '@/lib/regionHelpers'
import { SCHEDULE_SYNC_EVENT } from '@/lib/scheduleSync'

function uid() {
  return `sch-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

// One-time targeted migration for the official 2026 South schedule import.
// Drops the superseded seed entries (First Schedule.htm / April Schedule.htm)
// and any stored entry for an employee+day the official schedule now covers.
// Entries on days the official schedule leaves empty (off days) are kept.
const SOUTH_2026_MIGRATION_KEY = 'schedule-entries:south-2026-import-v2'

function migrateToSouth2026(raw: ScheduleEntry[]): ScheduleEntry[] {
  const covered = new Set(SOUTH_SCHEDULE_2026.map(e => `${e.employeeId}|${e.date}`))
  return raw.filter(e =>
    !e.id.startsWith('sch-fs-') &&
    !e.id.startsWith('sch-seed-') &&
    (e.id.startsWith('ss26-') || !covered.has(`${e.employeeId}|${e.date}`)),
  )
}

// Same for the official Q1 2027 import. A whole schedule applied earlier for this
// period (smart schedule or file import: many cells saved at the same moment)
// is replaced, including its cells on days that are off officially. Cells added
// one by one, and leave / day-off cells, are kept on days the schedule leaves empty.
const SOUTH_2027_Q1_MIGRATION_KEY = 'schedule-entries:south-2027-q1-import-v1'
const BULK_SIZE = 50

function migrateToSouth2027Q1(raw: ScheduleEntry[]): ScheduleEntry[] {
  const covered = new Set(SOUTH_SCHEDULE_2027.map(e => `${e.employeeId}|${e.date}`))
  const people  = new Set(SOUTH_SCHEDULE_2027.map(e => e.employeeId))
  const from = SOUTH_SCHEDULE_2027[0].date
  const to   = SOUTH_SCHEDULE_2027[SOUTH_SCHEDULE_2027.length - 1].date
  const perSave = new Map<string, number>()
  for (const e of raw) perSave.set(e.createdAt, (perSave.get(e.createdAt) ?? 0) + 1)
  return raw.filter(e => {
    if (e.id.startsWith('ss27-') || e.date < from || e.date > to) return true
    if (covered.has(`${e.employeeId}|${e.date}`)) return false
    const bulk = e.id.startsWith('sch-') && (perSave.get(e.createdAt) ?? 0) >= BULK_SIZE
    return !(bulk && people.has(e.employeeId))
  })
}

export type ScheduleInput = {
  employeeId:          string
  branchId?:           string
  date:                string
  cellType:            ScheduleCellType
  startTime?:          string
  endTime?:            string
  note:                string
  swapWithEmployeeId?: string   // for 'swap' type
}

function scheduleKey(region: Region) {
  return region === 'north' ? 'north-schedule-entries' : 'schedule-entries'
}

function seedsFor(region: Region): ScheduleEntry[] {
  return region === 'north'
    ? [
        ...(NORTH_Q1_ENTRIES as unknown as ScheduleEntry[]),
        ...(NORTH_Q2_ENTRIES as unknown as ScheduleEntry[]),
      ]
    : [...SOUTH_SCHEDULE_2026, ...SOUTH_SCHEDULE_2027]
}

/** Remember removed built-in cells, or they return on the next load. */
function forgetSeeds(region: Region, removed: ScheduleEntry[]) {
  const seedIds = new Set(seedsFor(region).map(s => s.id))
  storage.tombstoneAddMany(scheduleKey(region), removed.map(e => e.id).filter(id => seedIds.has(id)))
}

/** Read a region's schedule and make sure storage holds the same merged list. */
function loadEntries(region: Region): ScheduleEntry[] {
  const key   = scheduleKey(region)
  const seeds = seedsFor(region)
  let raw = storage.get<ScheduleEntry[] | null>(key, null)
  if (!Array.isArray(raw)) {
    storage.set(key, seeds)
    return seeds
  }
  if (region === 'south' && !storage.get(SOUTH_2026_MIGRATION_KEY, false)) {
    raw = migrateToSouth2026(raw)
    storage.set(key, raw)
    storage.set(SOUTH_2026_MIGRATION_KEY, true)
  }
  if (region === 'south' && !storage.get(SOUTH_2027_Q1_MIGRATION_KEY, false)) {
    raw = migrateToSouth2027Q1(raw)
    storage.set(key, raw)
    storage.set(SOUTH_2027_Q1_MIGRATION_KEY, true)
  }
  const existingIds = new Set(raw.map(e => e.id))
  const tombstoned  = storage.tombstoneGet(key)
  const missing     = seeds.filter(s => !existingIds.has(s.id) && !tombstoned.has(s.id))
  const merged      = [...raw.map(e => ({ ...e, cellType: e.cellType ?? 'branch' })), ...missing]
  if (missing.length > 0) storage.set(key, merged)
  return merged
}

export function useSchedule(region: Region = 'south') {
  const storageKey = scheduleKey(region)

  const employees = useMemo<Employee[]>(
    () => loadAllEmployees().filter(e => (e.region ?? 'south') === region), [region],
  )
  const branches = useMemo<Branch[]>(
    () => loadAllBranches().filter(b => (b.region ?? 'south') === region), [region],
  )

  // The list is kept together with the region it was read for. Switching region
  // must reload it: saving one region's list under the other's key used to
  // overwrite the whole schedule of the region the user switched to.
  const [state, setState] = useState(() => ({ region, entries: loadEntries(region) }))
  let current = state
  if (state.region !== region) {
    current = { region, entries: loadEntries(region) }
    setState(current)
  }
  const entries = current.entries

  const setEntries = useCallback((fn: (prev: ScheduleEntry[]) => ScheduleEntry[]) => {
    setState(s => ({ ...s, entries: fn(s.entries) }))
  }, [])

  // Save only real changes, then tell the other users of this hook.
  const saved = useRef(entries)
  const savedRegion = useRef(region)
  const [instanceId] = useState(() => Math.random().toString(36).slice(2))
  useEffect(() => {
    if (savedRegion.current !== region) {
      savedRegion.current = region
      saved.current = entries
      return
    }
    if (saved.current === entries) return
    saved.current = entries
    storage.set(storageKey, entries)
    window.dispatchEvent(new CustomEvent(SCHEDULE_SYNC_EVENT, { detail: { region, source: instanceId } }))
  }, [entries, region, storageKey, instanceId])

  // ── Real-time sync listener ──────────────────────────────────────────────
  // When another module (useWorkingDayOff, useAnnualLeave, etc.) writes a
  // sync entry to localStorage, it dispatches SCHEDULE_SYNC_EVENT.
  // We re-read from storage so the schedule grid updates immediately without
  // requiring the user to navigate away and back.
  useEffect(() => {
    function onSync(e: Event) {
      const { region: r, source } = (e as CustomEvent<{ region: Region; source?: string }>).detail
      if (r !== region || source === instanceId) return
      const raw = storage.get<ScheduleEntry[] | null>(storageKey, null)
      if (!raw) return
      const fresh = raw.map(e => ({ ...e, cellType: e.cellType ?? 'branch' }))
      saved.current = fresh   // already in storage
      setEntries(() => fresh)
    }
    window.addEventListener(SCHEDULE_SYNC_EVENT, onSync)
    return () => window.removeEventListener(SCHEDULE_SYNC_EVENT, onSync)
  }, [region, storageKey, instanceId, setEntries])

  const addEntry = useCallback((input: ScheduleInput) => {
    setEntries(prev => [...prev, { id: uid(), ...input, note: input.note ?? '', createdAt: new Date().toISOString() }])
  }, [setEntries])

  const addEntries = useCallback((inputs: ScheduleInput[]) => {
    const now = new Date().toISOString()
    setEntries(prev => [
      ...prev,
      ...inputs.map(inp => ({ id: uid(), ...inp, note: inp.note ?? '', createdAt: now })),
    ])
  }, [])

  // Replace all entries for given dates, then add new ones
  const overwriteEntries = useCallback((inputs: ScheduleInput[], dates: string[]) => {
    const now = new Date().toISOString()
    const dateSet = new Set(dates)
    forgetSeeds(region, entries.filter(e => dateSet.has(e.date)))
    setEntries(prev => {
      const kept = prev.filter(e => !dateSet.has(e.date))
      const added = inputs.map(inp => ({ id: uid(), ...inp, note: inp.note ?? '', createdAt: now }))
      return [...kept, ...added]
    })
  }, [entries, region, setEntries])

  const updateEntry = useCallback((id: string, input: ScheduleInput) => {
    setEntries(prev => prev.map(e => e.id === id ? { ...e, ...input } : e))
  }, [])

  const deleteEntry = useCallback((id: string) => {
    storage.tombstoneAdd(storageKey, id)
    setEntries(prev => prev.filter(e => e.id !== id))
  }, [storageKey])

  const resetEntries = useCallback(() => {
    forgetSeeds(region, entries)
    setEntries(() => [])
  }, [entries, region, setEntries])

  const alerts = useMemo((): ScheduleAlert[] => {
    // Current branch is now stored directly on employee.branchId
    const empMap = new Map(employees.map(e => [e.id, e.branchId ?? null]))

    const today = todayISO()
    return entries
      .filter(e => e.date >= today && (e.cellType === 'branch' || !e.cellType) && !!e.branchId)
      .flatMap((entry): ScheduleAlert[] => {
        const curBranch = empMap.get(entry.employeeId) ?? null
        if (curBranch === null || curBranch === entry.branchId) return []
        return [{ entry, currentBranchId: curBranch, scheduledBranchId: entry.branchId! }]
      })
      .sort((a, b) => a.entry.date.localeCompare(b.entry.date))
  }, [entries, employees])

  return {
    employees, branches, entries,
    alerts, addEntry, addEntries, overwriteEntries,
    updateEntry, deleteEntry, resetEntries,
  }
}
