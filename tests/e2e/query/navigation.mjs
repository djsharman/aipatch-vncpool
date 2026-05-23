import { api, evalJs, waitForNavigation, sleep, section, assert, assertEqual } from '../helpers.mjs'

export async function runNavigationTests(leaseId) {
  section('wait_for_navigation — fromUrl short-circuit')
  {
    const res = await waitForNavigation(leaseId, 2000, 'https://not-our-url.example/')
    assertEqual(res.ok, true, 'short-circuits when fromUrl differs from current')
  }

  section('wait_for_navigation — observed during parallel action')
  {
    const current = (await evalJs(leaseId, 'location.href')).value

    const [, nav] = await Promise.all([
      // Small delay so the common path exercises the live event listener; the
      // fromUrl arg is the safety net if the subscribe loses the race under load.
      (async () => {
        await sleep(150)
        await evalJs(leaseId, 'location.href = location.origin + "/#e2e-query-test"; null')
      })(),
      waitForNavigation(leaseId, 5000, current),
    ])
    assertEqual(nav.ok, true, 'wait_for_navigation resolved ok:true')
    assert(typeof nav.url === 'string' && nav.url !== current, `URL changed (${nav.url})`)
  }

  section('wait_for_navigation — timeout')
  {
    const start = Date.now()
    const { status, body } = await api('/api/interact/wait-for-navigation', { leaseId, timeoutMs: 500 })
    const elapsed = Date.now() - start
    assertEqual(status, 408, 'returns 408 on timeout')
    assertEqual(body.ok, false, 'ok:false in body')
    assert(elapsed >= 500 && elapsed < 2000, `waited ~500ms before timeout (${elapsed}ms)`)
  }
}

export async function runErrorPathTests() {
  section('all four — 400 for invalid leaseId')
  {
    const bad = 'not-a-uuid'
    const routes = [
      ['/api/interact/eval-js', { leaseId: bad, expression: '1' }],
      ['/api/interact/query-selector', { leaseId: bad, selector: 'body' }],
      ['/api/interact/wait-for-selector', { leaseId: bad, selector: 'body' }],
      ['/api/interact/wait-for-navigation', { leaseId: bad }],
    ]
    for (const [path, payload] of routes) {
      const { status } = await api(path, payload)
      assertEqual(status, 400, `${path} returns 400`)
    }
  }

  section('all four — 400 when no browser active')
  {
    const dead = '00000000-0000-0000-0000-000000000042'
    const routes = [
      ['/api/interact/eval-js', { leaseId: dead, expression: '1' }],
      ['/api/interact/query-selector', { leaseId: dead, selector: 'body' }],
      ['/api/interact/wait-for-selector', { leaseId: dead, selector: 'body' }],
      ['/api/interact/wait-for-navigation', { leaseId: dead }],
    ]
    for (const [path, payload] of routes) {
      const { status } = await api(path, payload)
      assertEqual(status, 400, `${path} returns 400 for no-browser lease`)
    }
  }
}
