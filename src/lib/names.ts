// ── Names for the screen ──────────────────────────────────────────────────
// Internal ids (emp-17, br-05) must never be shown. When a record points to
// someone who is not in the current list, use these instead of the id.
import { EMPLOYEES, NORTH_EMPLOYEES, BRANCHES, NORTH_BRANCHES, getEmpName } from '@/data/seedData'

const EMP_NAMES    = new Map([...EMPLOYEES, ...NORTH_EMPLOYEES].map(e => [e.id, getEmpName(e)]))
const BRANCH_NAMES = new Map([...BRANCHES, ...NORTH_BRANCHES].map(b => [b.id, b.storeNameAr || b.storeName]))

export function empNameById(id: string): string {
  return EMP_NAMES.get(id) || 'موظف محذوف'
}

export function branchNameById(id: string): string {
  return BRANCH_NAMES.get(id) || 'فرع محذوف'
}
