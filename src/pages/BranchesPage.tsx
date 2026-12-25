import { empNameById } from '@/lib/names'
import Modal from '@/components/ui/Modal'
import { toISODate, todayISO } from '@/lib/dates'
import { useState, useMemo } from 'react'
import {
  GitBranch, Plus, Pencil, Trash2, X, Save, Search,
  Users, Calendar, ChevronLeft, ChevronRight, Building2,
} from 'lucide-react'
import { useBranches }  from '@/hooks/useBranches'
import { useEmployees } from '@/hooks/useEmployees'
import { useSchedule }  from '@/hooks/useSchedule'
import { getEmpName }   from '@/data/seedData'
import { useRegion }    from '@/context/RegionContext'
import type { Branch }  from '@/types/hr'
import type { BranchInput } from '@/hooks/useBranches'

const WE = '#6B21A8'

// ── Helpers ───────────────────────────────────────────────────────────────
function todayStr() { return todayISO() }

function fmtDateDisplay(d: string) {
  return new Date(d + 'T00:00:00').toLocaleDateString('ar-EG', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}

const SHIFT_LABELS: Record<string, string> = {
  branch:  'في الفرع',
  visit:   'زيارة',
  swap:    'تبديل',
  off:     'راحة',
  annual:  'سنوي',
  sick:    'مرضي',
  note:    'ملاحظة',
  empty:   '—',
}

const ACTIVE_TYPES = new Set(['branch', 'visit', 'swap'])

// ── Branch Modal ──────────────────────────────────────────────────────────
const EMPTY_BRANCH: BranchInput = {
  ou: '', storeName: '', storeNameAr: '',
  ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
}

function BranchModal({
  editing, onClose, onSave, onDelete, region,
}: {
  editing:   Branch | null
  onClose:   () => void
  onSave:    (input: BranchInput & { region?: 'south' | 'north' }) => void
  onDelete?: () => void
  region:    'south' | 'north'
}) {
  const [form, setForm] = useState<BranchInput>(() =>
    editing
      ? {
          ou: editing.ou, storeName: editing.storeName, storeNameAr: editing.storeNameAr ?? '',
          ext1: editing.ext1, ext2: editing.ext2, ext3: editing.ext3,
          extSenior: editing.extSenior, test1: editing.test1, test2: editing.test2,
        }
      : EMPTY_BRANCH,
  )
  const set = (k: keyof BranchInput, v: string) => setForm(f => ({ ...f, [k]: v }))
  const L = ({ children }: { children: React.ReactNode }) => (
    <span className="block text-xs font-bold text-secondary mb-1">{children}</span>
  )
  const inp = ({ k, placeholder }: { k: keyof BranchInput; placeholder?: string }) => (
    <input value={String(form[k] ?? '')} onChange={e => set(k, e.target.value)}
      placeholder={placeholder} className="we-input text-xs w-full" />
  )

  return (
    <Modal label="بيانات الفرع" onClose={onClose}>
      <div className="w-full max-w-lg rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', maxHeight: '90vh' }}>
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b flex-shrink-0" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: `${WE}16` }}>
              <Building2 size={14} style={{ color: 'var(--we-text)' }} />
            </div>
            <h2 className="text-sm font-black text-primary">{editing ? 'تعديل الفرع' : 'إضافة فرع'}</h2>
          </div>
          <div className="flex items-center gap-1">
            {onDelete && (
              <button aria-label="حذف" onClick={onDelete} className="p-1.5 rounded-lg text-tertiary hover:text-red-400 hover:bg-red-500/10 transition-colors">
                <Trash2 size={14} />
              </button>
            )}
            <button aria-label="إغلاق" onClick={onClose} className="p-1.5 rounded-lg text-tertiary hover:text-primary hover:bg-elevated transition-colors">
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3" dir="rtl">
            <label className="block col-span-2"><L>اسم الفرع بالإنجليزي *</L>{inp({ k: 'storeName', placeholder: 'Mallawy' })}</label>
            <label className="block col-span-2"><L>اسم الفرع بالعربي</L>{inp({ k: 'storeNameAr', placeholder: 'ملوى' })}</label>
            <label className="block col-span-2"><L>كود OU</L>{inp({ k: 'ou', placeholder: 'wS00Xx000000' })}</label>
            <label className="block"><L>داخلي 1</L>{inp({ k: 'ext1', placeholder: '9070' })}</label>
            <label className="block"><L>داخلي 2</L>{inp({ k: 'ext2', placeholder: '9071' })}</label>
            <label className="block"><L>داخلي 3</L>{inp({ k: 'ext3', placeholder: '9072' })}</label>
            <label className="block"><L>داخلي السينيور</L>{inp({ k: 'extSenior', placeholder: '9073' })}</label>
            <label className="block"><L>تست 1</L>{inp({ k: 'test1', placeholder: '9920' })}</label>
            <label className="block"><L>تست 2</L>{inp({ k: 'test2', placeholder: '9921' })}</label>
          </div>
        </div>
        <div className="px-5 pb-5 flex gap-3 flex-shrink-0 border-t pt-4" style={{ borderColor: 'var(--border)' }}>
          <button
            onClick={() => {
              if (!form.storeName.trim()) { alert('اكتب اسم الفرع بالإنجليزي'); return }
              onSave({ ...form, region })
            }}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90"
            style={{ background: `linear-gradient(135deg,${WE},#4C1D95)` }}>
            {editing ? <><Save size={14} /> حفظ</> : <><Plus size={14} /> إضافة الفرع</>}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-elevated transition-colors" style={{ color: 'var(--text-secondary)' }}>إلغاء</button>
        </div>
      </div>
    </Modal>
  )
}

// ── Branch card ───────────────────────────────────────────────────────────
function BranchCard({
  branch, dailyStaff, onEdit,
}: {
  branch:     Branch
  dailyStaff: { empName: string; empCode: string; role: string; shift: string; startTime?: string; endTime?: string; note: string }[]
  onEdit:     () => void
}) {
  return (
    <div className="card overflow-hidden" style={{ borderRight: `4px solid ${WE}` }}>
      {/* Branch header */}
      <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-xs flex-shrink-0"
            style={{ background: `linear-gradient(135deg,${WE},#4C1D95)` }}>
            {(branch.storeNameAr || branch.storeName).slice(0, 2)}
          </div>
          <div>
            <h2 className="font-bold text-primary text-sm">{branch.storeNameAr || branch.storeName}</h2>
            <p className="text-[11px] font-mono text-tertiary">{branch.ou}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-black px-2 py-0.5 rounded-full flex items-center gap-1"
            style={{ background: `${WE}12`, color: 'var(--we-text)' }}>
            <Users size={9} /> {dailyStaff.length}
          </span>
          <button aria-label="تعديل" onClick={onEdit}
            className="p-1.5 rounded-lg text-tertiary hover:text-purple-400 hover:bg-purple-500/10 transition-colors">
            <Pencil size={13} />
          </button>
        </div>
      </div>

      {/* Daily staff table */}
      {dailyStaff.length === 0 ? (
        <div className="px-4 py-5 text-center">
          <p className="text-xs text-tertiary">مفيش حد مسجل في الفرع ده في اليوم ده</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="we-table w-full min-w-[460px]">
            <thead>
              <tr>
                <th className="text-right">الموظف</th>
                <th className="text-right">الكود</th>
                <th className="text-right">الدور</th>
                <th className="text-right">الحالة</th>
                <th className="text-right">الوقت</th>
                <th className="text-right">ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              {dailyStaff.map((s, i) => (
                <tr key={i}>
                  <td><span className="text-xs font-semibold text-primary">{s.empName}</span></td>
                  <td><span className="text-xs font-mono font-bold" style={{ color: 'var(--we-text)' }}>{s.empCode}</span></td>
                  <td><span className="text-[11px] text-secondary">{s.role}</span></td>
                  <td>
                    <span className="text-[11px] px-2 py-0.5 rounded-full font-semibold"
                      style={{ background: `${WE}12`, color: 'var(--we-text)' }}>
                      {s.shift}
                    </span>
                  </td>
                  <td>
                    <span className="text-xs font-mono text-secondary num">
                      {s.startTime && s.endTime ? `${s.startTime} – ${s.endTime}` : '—'}
                    </span>
                  </td>
                  <td><span className="text-[11px] text-tertiary">{s.note || '—'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────
export default function BranchesPage() {
  const { region } = useRegion()
  const { branches: allBranches, addBranch, updateBranch, deleteBranch } = useBranches()
  const { employees: allEmployees } = useEmployees()
  const { entries } = useSchedule(region)

  const branches = useMemo(
    () => allBranches.filter(b => (b.region ?? 'south') === region),
    [allBranches, region],
  )

  const employees = useMemo(
    () => allEmployees.filter(e => (e.region ?? 'south') === region),
    [allEmployees, region],
  )

  const [selectedDate, setSelectedDate] = useState(todayStr)
  const [search, setSearch]             = useState('')
  const [branchModal, setBranchModal]   = useState(false)
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null)

  // Employees map for fast lookup
  const empMap = useMemo(() => new Map(employees.map(e => [e.id, e])), [employees])

  // Entries for selected date — only active types
  const dayEntries = useMemo(
    () => entries.filter(e => e.date === selectedDate && ACTIVE_TYPES.has(e.cellType ?? 'branch')),
    [entries, selectedDate],
  )

  // Build daily staff per branch
  const dailyStaffByBranch = useMemo(() => {
    const map = new Map<string, typeof dayEntries>()
    dayEntries.forEach(entry => {
      if (!entry.branchId) return
      if (!map.has(entry.branchId)) map.set(entry.branchId, [])
      map.get(entry.branchId)!.push(entry)
    })
    return map
  }, [dayEntries])

  // Filtered branches by search
  const filteredBranches = useMemo(() => {
    const q = search.toLowerCase()
    if (!q) return branches
    return branches.filter(b =>
      b.storeName.toLowerCase().includes(q) ||
      (b.storeNameAr ?? '').includes(q) ||
      b.ou.toLowerCase().includes(q),
    )
  }, [branches, search])

  // Total active staff today
  const totalStaff = dayEntries.length

  // Date nav
  function changeDate(delta: number) {
    const d = new Date(selectedDate + 'T00:00:00')
    d.setDate(d.getDate() + delta)
    setSelectedDate(toISODate(d))
  }

  function handleBranchSave(input: BranchInput & { region?: 'south' | 'north' }) {
    if (editingBranch) updateBranch(editingBranch.id, input)
    else               addBranch({ ...input, region })
    setBranchModal(false); setEditingBranch(null)
  }

  function handleBranchDelete() {
    if (!editingBranch) return
    if (window.confirm(`حذف فرع «${editingBranch.storeNameAr || editingBranch.storeName}» نهائياً؟`)) {
      deleteBranch(editingBranch.id)
      setBranchModal(false); setEditingBranch(null)
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${WE}14` }}>
              <GitBranch size={16} color={'var(--we-text)'} strokeWidth={2} />
            </div>
            <h1 className="text-xl font-black text-primary">الفروع والتواجد اليومي</h1>
          </div>
          <p className="text-sm text-secondary">
            {fmtDateDisplay(selectedDate)}: {totalStaff} موظف في {branches.length} فرع
          </p>
        </div>
        <button
          onClick={() => { setEditingBranch(null); setBranchModal(true) }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 flex-shrink-0"
          style={{ background: `linear-gradient(135deg,${WE},#4C1D95)` }}>
          <Plus size={14} /> إضافة فرع
        </button>
      </div>

      {/* Toolbar */}
      <div className="card p-4 mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        {/* Date navigation */}
        <div className="flex items-center gap-1">
          <button aria-label="اليوم السابق" onClick={() => changeDate(-1)}
            className="p-1.5 rounded-lg hover:bg-elevated transition-colors text-tertiary hover:text-primary">
            <ChevronRight size={15} />
          </button>
          <div className="flex items-center gap-2 px-2">
            <Calendar size={13} style={{ color: 'var(--we-text)' }} />
            <input
              type="date"
              aria-label="التاريخ"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="we-input text-xs w-36 num"
            />
          </div>
          <button aria-label="اليوم التالي" onClick={() => changeDate(1)}
            className="p-1.5 rounded-lg hover:bg-elevated transition-colors text-tertiary hover:text-primary">
            <ChevronLeft size={15} />
          </button>
          {selectedDate !== todayStr() && (
            <button onClick={() => setSelectedDate(todayStr())}
              className="text-[11px] font-bold px-2 py-1 rounded-lg transition-colors"
              style={{ background: `${WE}14`, color: 'var(--we-text)' }}>
              اليوم
            </button>
          )}
        </div>

        {/* Search */}
        <div className="relative flex-1 w-full sm:max-w-xs">
          <Search size={12} className="absolute top-1/2 -translate-y-1/2 right-3 text-tertiary" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث باسم الفرع أو كود OU" aria-label="بحث في الفروع"
            className="we-input pr-8 text-xs w-full"
          />
        </div>
      </div>

      {/* Branch cards with daily staff */}
      {filteredBranches.length === 0 ? (
        <div className="card p-16 flex flex-col items-center gap-3 text-center">
          <GitBranch size={36} className="text-tertiary" strokeWidth={1.3} />
          <p className="text-secondary font-semibold text-sm">
            {search ? 'مفيش فرع بالاسم ده' : 'مفيش فروع في المنطقة دي'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBranches.map(branch => {
            const branchEntries = dailyStaffByBranch.get(branch.id) ?? []

            const dailyStaff = branchEntries.map(entry => {
              const emp = empMap.get(entry.employeeId)
              return {
                empName:   emp ? getEmpName(emp) : empNameById(entry.employeeId),
                empCode:   emp?.employeeCode ?? '—',
                role:      emp?.role ?? '—',
                shift:     SHIFT_LABELS[entry.cellType] ?? entry.cellType,
                startTime: entry.startTime,
                endTime:   entry.endTime,
                note:      entry.note ?? '',
              }
            }).sort((a, b) => {
              // Supervisors first, then Seniors, then Agents
              const order = { Supervisor: 0, Senior: 1, Agent: 2 }
              return (order[a.role as keyof typeof order] ?? 9) - (order[b.role as keyof typeof order] ?? 9)
            })

            return (
              <BranchCard
                key={branch.id}
                branch={branch}
                dailyStaff={dailyStaff}
                onEdit={() => { setEditingBranch(branch); setBranchModal(true) }}
              />
            )
          })}
        </div>
      )}

      {/* Branch modal */}
      {branchModal && (
        <BranchModal
          editing={editingBranch}
          region={region as 'south' | 'north'}
          onClose={() => { setBranchModal(false); setEditingBranch(null) }}
          onSave={handleBranchSave}
          onDelete={editingBranch ? handleBranchDelete : undefined}
        />
      )}
    </div>
  )
}
