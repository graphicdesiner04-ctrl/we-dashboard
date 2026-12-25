// ── Login hash ────────────────────────────────────────────────────────────
// scripts/set-password.mjs must use the same values.
const ITERATIONS = 600_000
const SALT_PREFIX = 'we-dashboard-login-v1|'

export async function loginKey(username: string, password: string): Promise<string> {
  const enc = new TextEncoder()
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: enc.encode(SALT_PREFIX + username.trim().toLowerCase()) },
    base, 256,
  )
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('')
}
