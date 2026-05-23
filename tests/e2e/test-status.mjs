/**
 * e2e: Status endpoint and uploads info.
 * Usage: node test-status.mjs
 */
import { api, get, checkout, release, section, assert, assertEqual, summary } from './helpers.mjs'

// ── status — baseline ─────────────────────────────────────────────────────────

section('status — baseline')
{
  const { status, body } = await get('/api/status')
  assertEqual(status, 200, 'returns 200')
  assert(typeof body.active === 'number', 'active is a number')
  assert(typeof body.maxConcurrent === 'number', 'maxConcurrent is a number')
  assert(typeof body.totalIssued === 'number', 'totalIssued is a number')
  assert(Array.isArray(body.displays), 'displays is an array')
  assert(Array.isArray(body.archive), 'archive is an array')
}

// ── status — active count reflects checkouts ──────────────────────────────────

section('status — active count')
{
  const { body: before } = await get('/api/status')
  const baseCount = before.active

  const co1 = await checkout()
  const co2 = await checkout()

  const { body: during } = await get('/api/status')
  assertEqual(during.active, baseCount + 2, `active count increased by 2 (was ${baseCount}, now ${during.active})`)

  const entry = during.displays.find(d => d.leaseId === co1.leaseId)
  assert(entry !== undefined, 'checked-out lease appears in displays list')
  assert(typeof entry.pid === 'number' && entry.pid > 0, 'display entry has a positive pid')
  assert(typeof entry.vncPort === 'number', 'display entry has vncPort')
  assert(typeof entry.id === 'number', 'display entry has DB id')

  await release(co1.leaseId)
  await release(co2.leaseId)

  const { body: after } = await get('/api/status')
  assertEqual(after.active, baseCount, 'active count returns to baseline after release')
}

// ── status — totalIssued increases ───────────────────────────────────────────

section('status — totalIssued')
{
  const { body: before } = await get('/api/status')
  const co = await checkout()
  await release(co.leaseId)
  const { body: after } = await get('/api/status')
  assert(after.totalIssued > before.totalIssued, `totalIssued increased (${before.totalIssued} → ${after.totalIssued})`)
}

// ── uploads info ──────────────────────────────────────────────────────────────

section('uploads info')
{
  const { status, body } = await get('/api/uploads/info')
  assertEqual(status, 200, 'returns 200')
  assert(typeof body.hostPath === 'string', 'hostPath is a string')
  assert(typeof body.containerPath === 'string', 'containerPath is a string')
  assert(typeof body.retentionDays === 'number', 'retentionDays is a number')
  assert(typeof body.policy === 'string', 'policy is a string')
}

summary('status')
