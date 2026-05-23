/**
 * e2e: eval_js / query_selector / wait_for_selector / wait_for_navigation.
 * Tests the Playwright-style assertion primitives against the vncPool dashboard.
 * Usage: node test-browser-query.mjs
 */
import { API, checkout, release, launchBrowser, section, assert, summary } from './helpers.mjs'
import { runEvalJsTests } from './query/eval-js.mjs'
import { runSelectorTests } from './query/selectors.mjs'
import { runNavigationTests, runErrorPathTests } from './query/navigation.mjs'

const co = await checkout()
const { leaseId } = co

try {
  section('launch browser')
  {
    const res = await launchBrowser(leaseId, API)
    assert(typeof res.debugPort === 'number', `debugPort returned (${res.debugPort})`)
  }

  await runEvalJsTests(leaseId)
  await runSelectorTests(leaseId)
  await runNavigationTests(leaseId)
  await runErrorPathTests()
} finally {
  await release(leaseId)
}

summary('browser-query')
