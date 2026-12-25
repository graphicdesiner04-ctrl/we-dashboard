// ── Region-aware storage helpers ──────────────────────────────────────────
// One loader for the employee and branch lists, shared by startup and hooks.
import type { Employee, Branch } from '@/types/hr'
import { EMPLOYEES, BRANCHES, NORTH_EMPLOYEES, NORTH_BRANCHES } from '@/data/seedData'
import { storage } from '@/lib/storage'

/** Saved records first, plus any seed the user has neither saved nor deleted. */
function loadWithSeeds<T extends { id: string }>(key: string, seeds: T[]): T[] {
  const raw = storage.get<T[] | null>(key, null)
  if (!Array.isArray(raw)) return [...seeds]
  const known   = new Set(raw.map(r => r.id))
  const deleted = storage.tombstoneGet(key)
  const missing = seeds.filter(s => !known.has(s.id) && !deleted.has(s.id))
  return missing.length > 0 ? [...raw, ...missing] : raw
}

export function loadAllEmployees(): Employee[] {
  return loadWithSeeds('employees', [...EMPLOYEES, ...NORTH_EMPLOYEES])
}

export function loadAllBranches(): Branch[] {
  return loadWithSeeds('branches', [...BRANCHES, ...NORTH_BRANCHES])
}
