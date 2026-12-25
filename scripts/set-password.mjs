// Change a login password: npm run set-password
// Only the hash is saved, in src/data/seedAuth.ts. Same values as src/lib/authHash.ts.
import { pbkdf2Sync } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const FILE = 'src/data/seedAuth.ts'
const key = (user, pass) =>
  pbkdf2Sync(pass, 'we-dashboard-login-v1|' + user.trim().toLowerCase(), 600_000, 32, 'sha256').toString('hex')

let hidden = false
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY })
const write = rl._writeToOutput?.bind(rl)
rl._writeToOutput = s => { if (!hidden) write?.(s) }
const lines = rl[Symbol.asyncIterator]()
async function ask(q, secret = false) {
  process.stdout.write(q)
  hidden = secret
  const { value, done } = await lines.next()
  hidden = false
  if (secret) process.stdout.write('\n')
  if (done) process.exit(1)
  return value
}

const src = readFileSync(FILE, 'utf8')
const accounts = [...src.matchAll(/id: '([^']+)', name: '([^']+)'/g)].map(m => ({ id: m[1], name: m[2] }))
const saved = existsSync('private/accounts.json') ? JSON.parse(readFileSync('private/accounts.json', 'utf8')) : []

accounts.forEach((a, i) => console.log(`${i + 1}. ${a.name}`))
const acc = accounts[Number(await ask('Account number: ')) - 1]
if (!acc) { console.error('No such account.'); process.exit(1) }
const known = saved.find(s => s.id === acc.id)?.username ?? ''
const user = (await ask(`Username${known ? ` [${known}]` : ''}: `)).trim() || known
const pass = await ask('New password (12+ characters, nothing shows while typing): ', true)
if (!user || pass.length < 12) { console.error('Not changed: the password needs 12 characters or more.'); process.exit(1) }
if (pass !== await ask('Type it again: ', true)) { console.error('Not changed: the two did not match.'); process.exit(1) }

const re = new RegExp(`(id: '${acc.id}'[^}]*?key: ')[0-9a-f]{64}(')`)
if (!re.test(src)) { console.error('Account not found in ' + FILE); process.exit(1) }
writeFileSync(FILE, src.replace(re, `$1${key(user, pass)}$2`))
console.log(`Done: ${acc.name}. It reaches the live site after the next push.`)
process.exit(0)
