/**
 * Run all vncPool e2e tests in sequence.
 * Usage: node run-all.mjs
 */
import { execSync } from 'child_process'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const dir = dirname(fileURLToPath(import.meta.url))

const suites = [
  'test-lease-lifecycle.mjs',
  'test-status.mjs',
  'test-admin.mjs',
  'test-browser-interact.mjs',
  'test-browser-query.mjs',
  'test-window-sizing.mjs',
  'test-app-launch.mjs',
  'test-ocr-locate.mjs',
  'test-screenshot-region.mjs',
  'test-input-methods.mjs',
  'test-multi-browser.mjs',
]

let passed = 0
let failed = 0
const results = []

console.log('━━━ vncPool e2e tests ━━━\n')

for (const suite of suites) {
  const name = suite.replace('.mjs', '')
  process.stdout.write(`Running ${name}...\n`)
  try {
    const output = execSync(`node ${join(dir, suite)}`, {
      env: { ...process.env },
      stdio: 'pipe',
      timeout: 120_000,
    }).toString()
    console.log(output)
    const match = output.match(/(\d+)\/(\d+) passed/)
    if (match) {
      const p = parseInt(match[1]), t = parseInt(match[2])
      passed += p
      failed += t - p
      results.push({ name, p, t, ok: p === t })
    } else {
      results.push({ name, p: 0, t: 0, ok: false })
      failed++
    }
  } catch (err) {
    const output = err.stdout?.toString() ?? ''
    const stderr = err.stderr?.toString() ?? ''
    if (output) console.log(output)
    if (stderr) console.error(stderr)
    const match = output.match(/(\d+)\/(\d+) passed/)
    if (match) {
      const p = parseInt(match[1]), t = parseInt(match[2])
      passed += p
      failed += t - p
      results.push({ name, p, t, ok: p === t })
    } else {
      console.error(`  ${name} crashed\n`)
      results.push({ name, p: 0, t: 0, ok: false })
      failed++
    }
  }
}

console.log('━━━ Results ━━━')
for (const r of results) {
  const icon = r.ok ? '✓' : '✗'
  console.log(`  ${icon} ${r.name}: ${r.p}/${r.t}`)
}
console.log(`\nTotal: ${passed} passed, ${failed} failed`)
if (failed > 0) process.exit(1)
