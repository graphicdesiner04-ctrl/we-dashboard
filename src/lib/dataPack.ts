// ── Private data file ─────────────────────────────────────────────────────
// A file marked `we-ts-pack` fills gaps instead of replacing: it adds records
// the browser does not have and fills empty employee / branch details. Saved
// edits and deletions always win, so it is safe to load on any device.
import { storage } from '@/lib/storage'

type Row = { id: string } & Record<string, unknown>
const PREFIX = 'we-ts-'
export const PACK_KEY = 'we-ts-pack'
const DETAILS = new Set(['employees', 'branches'])

export function mergePack(entries: [string, unknown][]): [string, unknown][] {
  return entries.filter(([k]) => k !== PACK_KEY).map(([fullKey, value]) => {
    const key = fullKey.slice(PREFIX.length)
    if (!Array.isArray(value)) {
      return [fullKey, { ...(value as object), ...storage.get<object>(key, {}) }]
    }
    const pack  = new Map((value as Row[]).map(r => [r.id, r]))
    const saved = storage.get<Row[] | null>(key, null) ?? []
    const gone  = storage.tombstoneGet(key)
    const known = new Set(saved.map(r => r.id))
    const kept  = !DETAILS.has(key) ? saved : saved.map(row => {
      const next: Row = { ...row }
      for (const [f, v] of Object.entries(pack.get(row.id) ?? {})) {
        if (typeof v === 'string' && v !== '' && (next[f] === '' || (next[f] === undefined && f.endsWith('Name')) || (next[f] === undefined && f === 'operatorAccount'))) next[f] = v
      }
      return next
    })
    return [fullKey, [...kept, ...[...pack.values()].filter(r => !known.has(r.id) && !gone.has(r.id))]]
  })
}
