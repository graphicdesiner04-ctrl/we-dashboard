import { useState, useCallback, useEffect } from 'react'
import type { Employee, EmployeeRole, LeaveReason, Region } from '@/types/hr'
import { loadAllEmployees } from '@/lib/regionHelpers'
import { storage } from '@/lib/storage'

export type EmployeeInput = {
  domainName: string
  user: string
  name: string
  nameEn: string
  email: string
  mobile: string
  nationalId: string
  employeeCode: string
  level?: number
  role?: EmployeeRole
  operatorAccount?: string
  dsPortalName?: string
  region?: Region
  joinedOn?: string
  leftOn?: string
  leftReason?: LeaveReason
}

function uid() {
  return `emp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

const RESIGNED_IDS = new Set(['emp-40']) // resigned 2026-04-15

export function useEmployees() {
  const [employees, setEmployees] = useState<Employee[]>(() =>
    loadAllEmployees().filter(e => !RESIGNED_IDS.has(e.id)),
  )

  useEffect(() => { storage.set('employees', employees) }, [employees])

  const addEmployee = useCallback((input: EmployeeInput) => {
    setEmployees(prev => [{ id: uid(), ...input }, ...prev])
  }, [])

  const updateEmployee = useCallback((id: string, input: Partial<EmployeeInput>) => {
    setEmployees(prev => prev.map(e => e.id === id ? { ...e, ...input } : e))
  }, [])

  const deleteEmployee = useCallback((id: string) => {
    storage.tombstoneAdd('employees', id)
    setEmployees(prev => prev.filter(e => e.id !== id))
  }, [])

  return { employees, addEmployee, updateEmployee, deleteEmployee }
}
