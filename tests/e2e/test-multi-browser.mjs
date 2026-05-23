/**
 * e2e: Multi-browser lifecycle — launch multiple browsers on one lease,
 * target them independently via pid, focus, close individually.
 * Usage: node test-multi-browser.mjs
 */
import {
  API, checkout, release, launchBrowser, closeBrowser, focusBrowser,
  sleep, section, assert, assertEqual, summary, api,
} from './helpers.mjs'

const DASHBOARD = API

const co = await checkout()
const { leaseId } = co

try {

  // ── launch first browser ─────────────────────────────────────────────────

  section('launch first browser')
  const b1 = await launchBrowser(leaseId, DASHBOARD)
  assert(typeof b1.pid === 'number', `first browser pid returned (${b1.pid})`)
  assert(typeof b1.debugPort === 'number', `first browser debugPort returned (${b1.debugPort})`)
  await sleep(3000)

  // ── launch second browser ────────────────────────────────────────────────

  section('launch second browser')
  const b2 = await launchBrowser(leaseId, `${DASHBOARD}/`)
  assert(typeof b2.pid === 'number', `second browser pid returned (${b2.pid})`)
  assert(b2.pid !== b1.pid, `pids are different (${b1.pid} vs ${b2.pid})`)
  assert(b2.debugPort !== b1.debugPort, `debug ports are different (${b1.debugPort} vs ${b2.debugPort})`)
  await sleep(3000)

  // ── navigate each browser independently using pid ────────────────────────

  section('navigate browsers independently via pid')
  {
    const r1 = await api('/api/interact/navigate', { leaseId, url: `${DASHBOARD}/`, pid: b1.pid })
    assertEqual(r1.status, 200, 'navigate first browser by pid succeeds')

    const r2 = await api('/api/interact/navigate', { leaseId, url: `${DASHBOARD}/`, pid: b2.pid })
    assertEqual(r2.status, 200, 'navigate second browser by pid succeeds')
  }

  // ── CDP route without pid errors when multiple browsers ──────────────────

  section('navigate without pid — errors with multiple browsers')
  {
    const { status, body } = await api('/api/interact/navigate', { leaseId, url: DASHBOARD })
    assertEqual(status, 400, 'navigate without pid returns 400')
    assert(body.error.includes('Multiple browsers'), 'error mentions multiple browsers')
    assert(body.error.includes(String(b1.pid)), 'error lists first pid')
    assert(body.error.includes(String(b2.pid)), 'error lists second pid')
  }

  // ── focus browser raises window ──────────────────────────────────────────

  section('focus browser by pid')
  {
    const r = await focusBrowser(leaseId, b1.pid)
    assertEqual(r.status, 200, 'focus first browser succeeds')
    assert(r.body.windowId != null, 'windowId returned')
  }

  // ── focus non-existent pid ───────────────────────────────────────────────

  section('focus non-existent browser pid')
  {
    const r = await focusBrowser(leaseId, 99999)
    assertEqual(r.status, 404, 'focus non-existent pid returns 404')
  }

  // ── close first browser ──────────────────────────────────────────────────

  section('close first browser')
  {
    const r = await closeBrowser(leaseId, b1.pid)
    assertEqual(r.status, 200, 'close first browser succeeds')
  }

  // ── second browser works without pid (only one left) ─────────────────────

  section('single remaining browser works without pid')
  {
    const r = await api('/api/interact/navigate', { leaseId, url: DASHBOARD })
    assertEqual(r.status, 200, 'navigate works without pid when one browser remains')
  }

  // ── close already-closed browser ─────────────────────────────────────────

  section('close already-closed browser')
  {
    const r = await closeBrowser(leaseId, b1.pid)
    assertEqual(r.status, 404, 'close already-closed browser returns 404')
  }

  // ── close second browser ─────────────────────────────────────────────────

  section('close second browser')
  {
    const r = await closeBrowser(leaseId, b2.pid)
    assertEqual(r.status, 200, 'close second browser succeeds')
  }

  // ── no browsers left — CDP routes error cleanly ──────────────────────────

  section('no browsers — navigate errors')
  {
    const r = await api('/api/interact/navigate', { leaseId, url: DASHBOARD })
    assertEqual(r.status, 400, 'navigate with no browsers returns 400')
    assert(r.body.error.includes('launch_browser'), 'error tells user to call launch_browser')
  }

  // ── launch a new browser after closing all — proves lease still works ────

  section('launch new browser after closing all')
  {
    const b3 = await launchBrowser(leaseId, DASHBOARD)
    assert(typeof b3.pid === 'number', `new browser pid returned (${b3.pid})`)
    await sleep(3000)

    const r = await api('/api/interact/navigate', { leaseId, url: `${DASHBOARD}/` })
    assertEqual(r.status, 200, 'navigate new browser works')

    const rc = await closeBrowser(leaseId, b3.pid)
    assertEqual(rc.status, 200, 'close new browser succeeds')
  }

} finally {
  await release(leaseId)
}

summary('multi-browser')
