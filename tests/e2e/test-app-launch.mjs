/**
 * E2E: native app launch/kill lifecycle.
 *
 * Tests launch_app and kill_app endpoints using a simple test script
 * placed in /vncPoolApps/test-app/run.sh.
 */
import { withLease, api, screenshot, sleep, assert, assertEqual, section, summary } from './helpers.mjs'

const TEST_BINARY = '/vncPoolApps/test-app/run.sh'

await withLease(async ({ leaseId }) => {
  section('Security — reject paths outside /vncPoolApps/')

  {
    const { status } = await api('/api/interact/launch-app', { leaseId, binary: '/usr/bin/xterm' })
    assertEqual(status, 403, 'rejects /usr/bin/xterm')
  }
  {
    const { status } = await api('/api/interact/launch-app', { leaseId, binary: '/vncPoolApps/../../etc/passwd' })
    assertEqual(status, 403, 'rejects path traversal')
  }
  {
    const { status } = await api('/api/interact/launch-app', { leaseId, binary: '/vncPoolApps/nonexistent/app' })
    assertEqual(status, 403, 'rejects nonexistent binary')
  }

  section('Launch — valid app')

  {
    const { status, body } = await api('/api/interact/launch-app', { leaseId, binary: TEST_BINARY })
    assertEqual(status, 200, 'launch-app returns 200')
    assert(body.ok === true, 'response has ok=true')
    assert(body.pid > 0, `pid is positive (${body.pid})`)
    assertEqual(body.binary, TEST_BINARY, 'binary path echoed back')
  }

  section('Launch — replaces existing app')

  {
    const { status, body } = await api('/api/interact/launch-app', { leaseId, binary: TEST_BINARY })
    assertEqual(status, 200, 'second launch-app returns 200 (replaces first)')
    assert(body.pid > 0, `new pid is positive (${body.pid})`)
  }

  section('Kill — running app')

  {
    const { status, body } = await api('/api/interact/kill-app', { leaseId })
    assertEqual(status, 200, 'kill-app returns 200')
    assert(body.ok === true, 'kill response has ok=true')
  }
  {
    const { status } = await api('/api/interact/kill-app', { leaseId })
    assertEqual(status, 404, 'second kill returns 404 (already dead)')
  }

  section('Launch with args and env')

  {
    const { status, body } = await api('/api/interact/launch-app', {
      leaseId,
      binary: TEST_BINARY,
      args: ['--test-flag', 'value'],
      env: { MY_TEST_VAR: 'hello' },
    })
    assertEqual(status, 200, 'launch with args+env returns 200')
    assert(body.pid > 0, 'pid returned')
  }

  // Clean up before lease release
  await api('/api/interact/kill-app', { leaseId })

  section('Screenshot still works (display is alive)')

  {
    const res = await screenshot(leaseId, 'e2e-app-launch-test')
    assert(res.ok === true, 'screenshot after app test succeeds')
  }
})

summary('app-launch')
