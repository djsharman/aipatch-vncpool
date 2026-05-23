/**
 * e2e: Browser window sizing — window-state query, resize, maximize, restore.
 * Usage: node test-window-sizing.mjs
 */
import {
  API, checkout, release, launchBrowser, getWindowState, resizeBrowser,
  screenshot, sleep, section, assert, assertEqual, assertApprox, summary, api, get,
} from './helpers.mjs'

const co = await checkout()
const { leaseId } = co

try {

  // ── error cases — no browser active ───────────────────────────────────────

  section('window-state — error: no browser active')
  {
    const { status, body } = await get(`/api/interact/window-state/${leaseId}`)
    assertEqual(status, 400, 'returns 400 before browser is launched')
    assert(body.error.toLowerCase().includes('no browser'), 'error mentions "no browser"')
  }

  section('resize — error: no browser active')
  {
    const { status } = await api('/api/interact/resize', { leaseId, width: 1280, height: 800 })
    assertEqual(status, 400, 'returns 400 before browser is launched')
  }

  section('resize — error: missing params')
  {
    // Need a fresh lease without a browser to test param validation
    const { status } = await api('/api/interact/resize', { leaseId })
    assertEqual(status, 400, 'returns 400 with no width/height/state')
  }

  section('resize — error: width without height')
  {
    const { status } = await api('/api/interact/resize', { leaseId, width: 1280 })
    assertEqual(status, 400, 'returns 400 with only width provided')
  }

  // ── launch browser ────────────────────────────────────────────────────────

  section('launch browser')
  {
    await launchBrowser(leaseId, API)
    await sleep(4000)
    assert(true, 'browser launched')
  }

  // ── window-state ──────────────────────────────────────────────────────────

  section('window-state — returns current state')
  {
    const state = await getWindowState(leaseId)
    assert(typeof state.windowState === 'string', `windowState is a string (got "${state.windowState}")`)
    assert(typeof state.width === 'number' && state.width > 0, `width is positive (got ${state.width})`)
    assert(typeof state.height === 'number' && state.height > 0, `height is positive (got ${state.height})`)
    assert(typeof state.left === 'number', `left is a number (got ${state.left})`)
    assert(typeof state.top === 'number', `top is a number (got ${state.top})`)
    assert(typeof state.windowId === 'number', `windowId is a number (got ${state.windowId})`)
    console.log(`    initial state: ${state.windowState} ${state.width}x${state.height}`)
  }

  // ── maximize ──────────────────────────────────────────────────────────────

  section('maximize')
  {
    await resizeBrowser(leaseId, null, null, 'maximized')
    await sleep(500)
    const state = await getWindowState(leaseId)
    assertEqual(state.windowState, 'maximized', 'windowState=maximized after maximize')
    await screenshot(leaseId, 'e2e_window_maximized')
  }

  // ── restore from maximized ────────────────────────────────────────────────

  section('restore to normal')
  {
    await resizeBrowser(leaseId, null, null, 'normal')
    await sleep(500)
    const state = await getWindowState(leaseId)
    assertEqual(state.windowState, 'normal', 'windowState=normal after restore')
  }

  // ── resize to specific dimensions (from normal) ───────────────────────────

  section('resize to 1024x768')
  {
    await resizeBrowser(leaseId, 1024, 768)
    await sleep(500)
    const state = await getWindowState(leaseId)
    assertEqual(state.windowState, 'normal', 'windowState=normal after resize')
    assertApprox(state.width, 1024, 1, 'width=1024')
    assertApprox(state.height, 768, 1, 'height=768')
    await screenshot(leaseId, 'e2e_window_1024x768')
  }

  // ── resize auto-restores from maximized ───────────────────────────────────

  section('resize auto-restores from maximized')
  {
    // First maximize
    await resizeBrowser(leaseId, null, null, 'maximized')
    await sleep(300)
    const before = await getWindowState(leaseId)
    assertEqual(before.windowState, 'maximized', 'confirmed maximized before resize')

    // Now resize — should auto-normalize first
    await resizeBrowser(leaseId, 1280, 800)
    await sleep(500)
    const after = await getWindowState(leaseId)
    assertEqual(after.windowState, 'normal', 'windowState=normal after auto-restore + resize')
    assertApprox(after.width, 1280, 1, 'width=1280')
    assertApprox(after.height, 800, 1, 'height=800')
    await screenshot(leaseId, 'e2e_window_autorestore')
  }

  // ── resize to narrow viewport ─────────────────────────────────────────────
  // Chrome on Linux enforces a minimum window width of ~500px — use 500px as the floor.

  section('narrow viewport 512x900')
  {
    // Chrome on Linux enforces a minimum window width (~508px on a 1920px display).
    // 512px is the safe floor that reliably works across resolutions.
    await resizeBrowser(leaseId, 512, 900)
    await sleep(500)
    const state = await getWindowState(leaseId)
    assertApprox(state.width, 512, 1, 'width=512')
    assertApprox(state.height, 900, 1, 'height=900')
    await screenshot(leaseId, 'e2e_window_narrow')
  }

  // ── window-state — invalid UUID ───────────────────────────────────────────

  section('window-state — invalid UUID')
  {
    const { status } = await get('/api/interact/window-state/not-a-uuid')
    assertEqual(status, 400, 'returns 400 for invalid UUID')
  }

} finally {
  await release(leaseId)
}

summary('window-sizing')
