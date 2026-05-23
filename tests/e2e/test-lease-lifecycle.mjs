/**
 * e2e: Lease lifecycle — checkout, validate, renew, release and error cases.
 * Usage: node test-lease-lifecycle.mjs
 */
import { api, get, checkout, release, section, assert, assertEqual, summary, sleep } from './helpers.mjs'

// ── checkout ──────────────────────────────────────────────────────────────────

section('checkout')

const co = await (async () => {
  const { status, body } = await api('/api/checkout')
  assertEqual(status, 200, 'returns 200')
  assert(/^:\d+$/.test(body.display), `display format is :N (got ${body.display})`)
  assert(/^[0-9a-f-]{36}$/.test(body.leaseId), 'leaseId is a UUID')
  assert(new Date(body.expiresAt).getTime() > Date.now(), 'expiresAt is in the future')
  assert(typeof body.vncPort === 'number' && body.vncPort > 5900, `vncPort is a number > 5900 (got ${body.vncPort})`)
  return body
})()

// ── validate ──────────────────────────────────────────────────────────────────

section('validate — active lease')
{
  const { status, body } = await get(`/api/validate/${co.leaseId}`)
  assertEqual(status, 200, 'returns 200')
  assertEqual(body.valid, true, 'valid=true')
  assertEqual(body.display, co.display, 'display matches checkout')
  assert(body.socketAlive === true, 'socketAlive=true (Xvfb is running)')
}

section('validate — unknown leaseId')
{
  const { status, body } = await get('/api/validate/00000000-0000-0000-0000-000000000000')
  assertEqual(status, 410, 'returns 410')
  assertEqual(body.valid, false, 'valid=false')
}

section('validate — malformed leaseId')
{
  const { status, body } = await get('/api/validate/not-a-uuid')
  assertEqual(status, 410, 'returns 410')
  assertEqual(body.valid, false, 'valid=false')
}

// ── renew ─────────────────────────────────────────────────────────────────────

section('renew')
{
  const originalExpiry = new Date(co.expiresAt).getTime()
  await sleep(100)
  const { status, body } = await api('/api/renew', { leaseId: co.leaseId })
  assertEqual(status, 200, 'returns 200')
  assert(new Date(body.expiresAt).getTime() > originalExpiry, 'new expiry is later than original')
}

section('renew — unknown leaseId')
{
  const { status } = await api('/api/renew', { leaseId: '00000000-0000-0000-0000-000000000000' })
  assert(status === 410 || status === 404, `returns 410 or 404 (got ${status})`)
}

// ── release ───────────────────────────────────────────────────────────────────

section('release')
{
  const { status } = await api('/api/release', { leaseId: co.leaseId })
  assertEqual(status, 200, 'returns 200')
}

section('validate — after release')
{
  const { status, body } = await get(`/api/validate/${co.leaseId}`)
  assertEqual(status, 410, 'returns 410 after release')
  assertEqual(body.reason, 'released', 'reason=released')
}

section('release — double release')
{
  const { status } = await api('/api/release', { leaseId: co.leaseId })
  assertEqual(status, 410, 'returns 410 on double-release')
}

section('release — unknown leaseId')
{
  const { status } = await api('/api/release', { leaseId: '00000000-0000-0000-0000-000000000000' })
  assertEqual(status, 404, 'returns 404')
}

// ── renew — after release ─────────────────────────────────────────────────────

section('renew — after release')
{
  const { status } = await api('/api/renew', { leaseId: co.leaseId })
  assertEqual(status, 410, 'returns 410 after release')
}

summary('lease-lifecycle')
