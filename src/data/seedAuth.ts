// ── Login accounts ────────────────────────────────────────────────────────
// This file is public. `key` is a slow one-way hash of username + password
// (see src/lib/authHash.ts); neither of them is written here.
// To change a password: npm run set-password

import type { UserAccount } from '@/types/auth'

export const AUTH_ACCOUNTS: UserAccount[] = [
  { id: 'usr-01', name: 'Ahmed Galal', role: 'Senior', employeeId: 'emp-13',
    key: 'd33b3c72c91b7341a1207b6800f9985e6658a105a85b78960081897852bb0c0d' },
  { id: 'usr-02', name: 'Mohamed Hisham', role: 'Senior', employeeId: 'emp-14',
    key: 'ad45e6f20f750bc76fa48a77e985275be53ac7114cb9fb0a9c585ad6a07d681e' },
  { id: 'usr-03', name: 'Ahmed Hassan', role: 'Senior', employeeId: 'emp-15',
    key: '8d58acb14449b31bdc7b77ea1f0b86b8da745209680e9845310ce1843cf4af11' },
  { id: 'usr-04', name: 'Ali Mahrous', role: 'Senior', employeeId: 'emp-16',
    key: '21b79bf20c1ceec8e7eed008372d557f09e77b3922f6d9dd631adbba5dd135d4' },
  { id: 'usr-05', name: 'Ahmed Alaa', role: 'Senior', employeeId: 'emp-17',
    key: 'c29e5335b19ed2e3908030a3811124efd7300aae365f62fcdb3a5d2d0870651b' },
  { id: 'usr-06', name: 'Mohamed Sholkamy', role: 'Super', employeeId: 'emp-42',
    key: '3212f0dbb7d8cb2e77ea333af5b072d74097240f8b59c61fc9f257fd1e439345' },
  { id: 'usr-n01', name: 'Anas Wael', role: 'Senior', employeeId: 'emp-n21',
    key: '48cca6bbde963f2a4184da55db0f9e37b3071df16a74aecf31c20a389a90f310' },
  { id: 'usr-n02', name: 'Mahmoud Nour-Eldeen', role: 'Senior', employeeId: 'emp-n22',
    key: '098e3a389647ac9509954d46f23e17c6b65264d0b011cc6d074227701505bcd4' },
  { id: 'usr-n03', name: 'Amr Salah', role: 'Senior', employeeId: 'emp-n23',
    key: '9118d6a99180453c4ae5277722bc86169642f8560e0aa97b81087f0dc7638a48' },
  { id: 'usr-n04', name: 'Mohamed Shalkamy', role: 'Senior', employeeId: 'emp-n24',
    key: '2be034e2b1933060a7fe1b41878342479c49d7e22e6cde6b01666d2fa33d5786' },
  { id: 'usr-n05', name: 'Bishoy Megeed', role: 'Senior', employeeId: 'emp-n25',
    key: 'c42035613912fc2cf1f60423d01aeef24b50b2196e6f64835d70e9c9bd5abebe' },
  { id: 'usr-n06', name: 'Ahmed Bahaa Elshafaay', role: 'Super',
    key: '32be3ce15287d8e527205d55387d4004b7008a3bda4ac13b644731fae86f4054' },
]
