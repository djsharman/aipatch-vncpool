/**
 * e2e: Browser interaction — launch, navigate, click, type, key, screenshot.
 * Uses the vncPool dashboard as the test target (always available).
 * Usage: node test-browser-interact.mjs
 */
import {
  API, checkout, release, launchBrowser, navigate, click, clickSelector,
  focusSelector, typeText, pressKey, screenshot, sleep,
  section, assert, assertEqual, summary, api, get,
} from './helpers.mjs'

const DASHBOARD = API  // test against the dashboard itself

const co = await checkout()
const { leaseId } = co

try {

  // ── launch browser ────────────────────────────────────────────────────────

  section('launch browser')
  {
    const res = await launchBrowser(leaseId, DASHBOARD)
    assert(typeof res.debugPort === 'number', `debugPort returned (${res.debugPort})`)
    await sleep(4000)  // wait for Chrome to start and page to load
  }

  // ── screenshot — confirm page loaded ─────────────────────────────────────

  section('screenshot')
  {
    const res = await screenshot(leaseId, 'e2e_browser_launch')
    assert(typeof res.path === 'string' && res.path.endsWith('.png'), `screenshot path returned (${res.path})`)
  }

  // ── navigate ──────────────────────────────────────────────────────────────

  section('navigate')
  {
    const { status } = await api('/api/interact/navigate', { leaseId, url: `${DASHBOARD}/` })
    assertEqual(status, 200, 'navigate returns 200')
    await sleep(1500)
    await screenshot(leaseId, 'e2e_after_navigate')
  }

  // ── navigate — no browser active ──────────────────────────────────────────

  section('navigate — error: no browser for unknown lease')
  {
    const { status, body } = await api('/api/interact/navigate', {
      leaseId: '00000000-0000-0000-0000-000000000000',
      url: 'https://example.com',
    })
    assertEqual(status, 400, 'returns 400 for unknown lease')
    assert(typeof body.error === 'string', 'error message present')
  }

  // ── click at coordinates (vnc — default) ──────────────────────────────────

  section('click at coordinates (vnc)')
  {
    const { status } = await api('/api/interact/click', { leaseId, x: 100, y: 100 })
    assertEqual(status, 200, 'click returns 200')
  }

  // ── click at coordinates (cdp) ────────────────────────────────────────────

  section('click at coordinates (cdp)')
  {
    const { status, body } = await api('/api/interact/click', { leaseId, x: 100, y: 100, method: 'cdp' })
    assertEqual(status, 200, 'cdp click returns 200')
    assertEqual(body.method, 'cdp', 'method is cdp in response')
  }

  // ── click cdp — no browser for unknown lease ─────────────────────────────

  section('click cdp — error: no browser for unknown lease')
  {
    const { status, body } = await api('/api/interact/click', {
      leaseId: '00000000-0000-0000-0000-000000000000',
      x: 50, y: 50, method: 'cdp',
    })
    // 410 from getDisplay (lease not found) — not 400 (no browser)
    assert(status === 400 || status === 410, `returns 4xx for unknown lease cdp click (got ${status})`)
  }

  // ── click-selector ────────────────────────────────────────────────────────

  section('click-selector — error: element not found')
  {
    // This selector won't exist on the dashboard — should get a 500 with a clear message
    const { status, body } = await api('/api/interact/click-selector', {
      leaseId,
      selector: 'button.does-not-exist-xyz',
    })
    assertEqual(status, 500, 'returns 500 when element not found')
    assert(body.error === 'click-selector failed', 'error field set')
  }

  // ── focus-selector — error: element not found ─────────────────────────────

  section('focus-selector — error: element not found')
  {
    const { status } = await api('/api/interact/focus-selector', {
      leaseId,
      selector: 'input.does-not-exist-xyz',
    })
    assertEqual(status, 500, 'returns 500 when element not found')
  }

  // ── type text ─────────────────────────────────────────────────────────────

  section('type text — CDP method')
  {
    const { status } = await api('/api/interact/type', { leaseId, text: 'hello', method: 'cdp' })
    assertEqual(status, 200, 'type returns 200')
  }

  // ── key press ─────────────────────────────────────────────────────────────

  section('key press')
  {
    const { status } = await api('/api/interact/key', { leaseId, key: 'Escape' })
    assertEqual(status, 200, 'key returns 200')
  }

  // ── interact error cases — no browser for lease ───────────────────────────

  section('interact — error: lease not found or expired')
  {
    const deadLeaseId = '00000000-0000-0000-0000-000000000001'
    const checks = await Promise.all([
      api('/api/interact/click',    { leaseId: deadLeaseId, x: 0, y: 0 }),
      api('/api/interact/type',     { leaseId: deadLeaseId, text: 'x' }),
      api('/api/interact/key',      { leaseId: deadLeaseId, key: 'Return' }),
      api('/api/interact/screenshot', { leaseId: deadLeaseId }),
    ])
    for (const { status } of checks) {
      assert(status === 400 || status === 410, `returns 4xx for dead lease (got ${status})`)
    }
  }

} finally {
  await release(leaseId)
}

summary('browser-interact')
