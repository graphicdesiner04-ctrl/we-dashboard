// Stops private data from reaching the public repository.
// Runs before every build and commit: npm run check-private
import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const files = execSync('git ls-files -z --cached --others --exclude-standard', { encoding: 'utf8' })
  .split('\0').filter(f => f && existsSync(f) && f !== 'package-lock.json' && f !== 'scripts/check-private.mjs')

const RULES = [
  ['national id',    /(?<!\d)[23]\d{13}(?!\d)/],
  ['mobile number',  /(?<!\d)01[0125]\d{8}(?!\d)/],
  ['email',          /[\w.+-]+@(?!te\.eg['"`]\s*\})[\w-]+\.[a-z]{2,}/i],
  ['internal ip',    /(?<![\d.])(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})(?![\d.])/],
  ['ou code',        /\bwS\d{2}[A-Z][a-z]\d{6}\b/i],
  ['plain password', /\bpassword\s*:\s*['"`][^'"`]+['"`]/i],
]
const ALLOWED = /name@te\.eg|ahmed@te\.eg|noreply@anthropic\.com|wS00Xx000000|postgres:password@localhost|git@github\.com/g

// On the owner's computer, also look for the exact private values.
const exact = new Map()
const PACK = 'private/we-dashboard-full-data.json'
if (existsSync(PACK)) {
  const pack = JSON.parse(readFileSync(PACK, 'utf8'))
  const FIELDS = ['email', 'mobile', 'nationalId', 'domainName', 'user', 'ou', 'test1', 'test2', 'serial', 'gateway', 'printer', 'fingerPrint', 'managerEmail', 'pcSenior']
  for (const [key, rows] of Object.entries(pack)) {
    for (const row of Array.isArray(rows) ? rows : [rows]) {
      for (const f of FIELDS) if (typeof row?.[f] === 'string' && row[f].length > 5) exact.set(row[f].toLowerCase(), `${key} ${f}`)
      if (/eval|records/.test(key) && typeof row?.note === 'string' && row.note.length > 20) exact.set(row.note.toLowerCase(), `${key} note`)
    }
  }
}

const problems = []
for (const file of files) {
  readFileSync(file, 'utf8').split('\n').forEach((raw, i) => {
    const line = raw.replace(ALLOWED, '')
    for (const [name, re] of RULES) if (re.test(line)) problems.push(`${file}:${i + 1}  ${name}`)
    const low = line.toLowerCase()
    for (const [v, name] of exact) if (low.includes(v)) problems.push(`${file}:${i + 1}  ${name}`)
  })
}
if (problems.length) {
  console.error('Private data found. Move it to the private data file:\n' + [...new Set(problems)].slice(0, 60).join('\n'))
  process.exit(1)
}
console.log(`No private data in ${files.length} files.`)
