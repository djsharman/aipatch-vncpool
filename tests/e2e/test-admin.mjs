/**
 * e2e: Admin endpoints — force-release by DB id, trigger-sweep.
 * Usage: node test-admin.mjs
 */
import { api, get, del, checkout, release, section, assert, assertEqual, summary, sleep } from './helpers.mjs'

// ── admin force-release ───────────────────────────────────────────────────────

section('admin force-release by DB id')
{
  const co = await checkout()

  // Get the DB id from /api/status
  const { body: st } = await get('/api/status')
  const entry = st.displays.find(d => d.leaseId === co.leaseId)
  assert(entry !== undefined, 'lease appears in status before force-release')

  const { status } = await del(`/api/admin/display/${entry.id}`)
  assertEqual(status, 200, 'force-release returns 200')

  // Validate should now be 410
  const { status: vStatus, body: vBody } = await get(`/api/validate/${co.leaseId}`)
  assertEqual(vStatus, 410, 'validate returns 410 after force-release')
  assert(vBody.valid === false, 'valid=false after force-release')
}

section('admin force-release — unknown id')
{
  const { status } = await del('/api/admin/display/999999999')
  assertEqual(status, 404, 'returns 404 for unknown id')
}

// ── admin trigger-sweep ───────────────────────────────────────────────────────

section('admin trigger-sweep — cleans up expired lease')
{
  // We don't have direct DB access here, so we verify the endpoint is callable
  // and that it reports a non-negative swept count.
  // The full sweep scenario is covered in the integration tests which have DB access.
  const { status, body } = await api('/api/admin/trigger-sweep')
  assertEqual(status, 200, 'trigger-sweep returns 200')
  assert(typeof body.swept === 'number' && body.swept >= 0, `swept is a non-negative number (got ${body.swept})`)
}

// ── admin no-expiry checkout ──────────────────────────────────────────────────

section('admin no-expiry checkout')
{
  const { status, body } = await api('/api/admin/checkout')
  assertEqual(status, 200, 'returns 200')
  assert(/^:\d+$/.test(body.display), `display format is :N (got ${body.display})`)
  assertEqual(body.noExpiry, true, 'noExpiry=true')

  // Validate it
  const { body: val } = await get(`/api/validate/${body.leaseId}`)
  assert(val.valid === true, 'no-expiry lease is valid')

  // Clean up via force-release
  const { body: st } = await get('/api/status')
  const entry = st.displays.find(d => d.leaseId === body.leaseId)
  await del(`/api/admin/display/${entry.id}`)
}

summary('admin')
