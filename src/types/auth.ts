// ── WE Technical Support Dashboard — Auth Types ──────────────────────────

export type UserRole = 'Senior' | 'Super' | 'Supervisor' | 'Admin'

export interface UserAccount {
  id: string
  name: string          // display name (English)
  role: UserRole
  key: string           // hash of username + password, see lib/authHash.ts
  employeeId?: string   // links to Employee record if applicable
}

export interface AuthSession {
  userId: string
  username: string
  name: string
  role: UserRole
  loginAt: string       // ISO datetime
}
