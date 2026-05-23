/**
 * E2E: screenshot_region endpoint.
 *
 * Checks out a display, captures regions at various settings,
 * and verifies the files exist with correct dimensions.
 */
import { execSync } from 'child_process'
import { withLease, api, screenshot, screenshotRegion, sleep, assert, assertEqual, section, summary } from './helpers.mjs'

// The API returns the container-internal path (under /screenshots). When this
// test runs on the host (e.g. releaseWarden smoke), that path must be remapped
// to the host side of the bind mount before `identify` can read the file.
// The host dir is deploy config, not hardcoded here: the Makefile sources it
// from .env and smoke passes it inline. Fresh clones fall back to ./screenshots.
const HOST_SCREENSHOTS_DIR = process.env.VNCPOOL_SCREENSHOTS_DIR || './screenshots'
const hostPath = p => p.replace(/^\/screenshots(?=\/|$)/, HOST_SCREENSHOTS_DIR)

await withLease(async ({ leaseId }) => {
  // Wait for display to be fully up
  await sleep(2000)

  section('screenshot-region — validation')

  {
    const { status } = await api('/api/interact/screenshot-region', {
      leaseId: '00000000-0000-0000-0000-000000000000',
      x: 0, y: 0, width: 100, height: 100,
    })
    assertEqual(status, 410, 'returns 410 for unknown lease')
  }
  {
    const { status } = await api('/api/interact/screenshot-region', {
      leaseId, x: -10, y: 0, width: 100, height: 100,
    })
    assertEqual(status, 400, 'returns 400 for negative x')
  }
  {
    const { status } = await api('/api/interact/screenshot-region', {
      leaseId, x: 0, y: 0, width: 0, height: 100,
    })
    assertEqual(status, 400, 'returns 400 for zero width')
  }
  {
    const { status } = await api('/api/interact/screenshot-region', {
      leaseId, x: 0, y: 0, width: 100, height: 100, scale: 5,
    })
    assertEqual(status, 400, 'returns 400 for scale > 4')
  }

  section('screenshot-region — basic capture')

  {
    const res = await screenshotRegion(leaseId, 100, 100, 300, 200)
    assert(res.ok === true, 'ok is true')
    assert(typeof res.path === 'string' && res.path.endsWith('.png'), `path ends with .png: ${res.path}`)
    assertEqual(res.region.x, 100, 'region.x = 100')
    assertEqual(res.region.y, 100, 'region.y = 100')
    assertEqual(res.region.width, 300, 'region.width = 300')
    assertEqual(res.region.height, 200, 'region.height = 200')
    assertEqual(res.outputSize.width, 300, 'outputSize.width = 300 (scale 1)')
    assertEqual(res.outputSize.height, 200, 'outputSize.height = 200 (scale 1)')
    assertEqual(res.scale, 1, 'scale = 1')

    // Verify the file exists and has correct dimensions using identify
    try {
      const info = execSync(`identify -format '%wx%h' '${hostPath(res.path)}'`, { encoding: 'utf8' }).trim()
      assertEqual(info, '300x200', `actual image dimensions are 300x200 (got ${info})`)
    } catch (e) {
      assert(false, `identify failed: ${e.message}`)
    }
  }

  section('screenshot-region — scale=2 doubles output')

  {
    const res = await screenshotRegion(leaseId, 0, 0, 200, 150, 2)
    assertEqual(res.outputSize.width, 400, 'outputSize.width = 400 (scale 2)')
    assertEqual(res.outputSize.height, 300, 'outputSize.height = 300 (scale 2)')
    assertEqual(res.scale, 2, 'scale = 2')

    try {
      const info = execSync(`identify -format '%wx%h' '${hostPath(res.path)}'`, { encoding: 'utf8' }).trim()
      assertEqual(info, '400x300', `actual image dimensions doubled to 400x300 (got ${info})`)
    } catch (e) {
      assert(false, `identify failed for scale=2: ${e.message}`)
    }
  }

  section('screenshot-region — custom filename')

  {
    const fname = `e2e_region_test_${Date.now()}`
    const res = await screenshotRegion(leaseId, 50, 50, 100, 100, 1, fname)
    assert(res.path.includes(fname), `path contains custom filename: ${res.path}`)
  }

  section('screenshot-region — full display capture at origin')

  {
    const res = await screenshotRegion(leaseId, 0, 0, 1920, 1080)
    assert(res.ok === true, 'full display region capture succeeds')
    assertEqual(res.outputSize.width, 1920, 'full display width = 1920')
    assertEqual(res.outputSize.height, 1080, 'full display height = 1080')
  }
})

summary('screenshot-region')
