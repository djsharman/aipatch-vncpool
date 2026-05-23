import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { apiFetch, txt, err } from './api.js'

export function registerDomTools(server: McpServer): void {
  server.tool(
    'click_selector',
    'Click an element on the page by CSS selector — no coordinates needed. Works reliably for buttons, links, inputs. Optionally filter by text content (e.g. click the button that says "Submit"). Requires launch_browser to have been called.',
    {
      leaseId: z.string().describe('Your leaseId'),
      selector: z.string().describe('CSS selector, e.g. "button[type=submit]", "input[name=username]", "a.nav-link"'),
      textMatch: z.string().optional().describe('Optional: only match elements whose text contains this string, e.g. "Sign in"'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active.'),
    },
    async ({ leaseId, selector, textMatch, pid }) => {
      const result = await apiFetch('/api/interact/click-selector', { method: 'POST', body: JSON.stringify({ leaseId, selector, textMatch, pid }) })
      if (result.status === 200) return txt(`Clicked: ${selector}${textMatch ? ` (text: "${textMatch}")` : ''}`)
      return err(`click_selector failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'focus_selector',
    'Focus an element by CSS selector so subsequent type_text calls go to it. Useful for targeting a specific input field without needing coordinates. Requires launch_browser.',
    {
      leaseId: z.string().describe('Your leaseId'),
      selector: z.string().describe('CSS selector of the element to focus, e.g. "input[name=username]", "textarea"'),
      nth: z.coerce.number().optional().describe('0-based index when multiple elements match (e.g. nth=1 for the second password field)'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active.'),
    },
    async ({ leaseId, selector, nth, pid }) => {
      const result = await apiFetch('/api/interact/focus-selector', { method: 'POST', body: JSON.stringify({ leaseId, selector, nth, pid }) })
      if (result.status === 200) return txt(`Focused: ${selector}`)
      return err(`focus_selector failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'eval_js',
    'Run a JavaScript expression in the browser page and return the result. Use this for assertions like checking location.pathname, reading element text, counting rows, or calling page APIs. Prefer query_selector for passive element reads — use eval_js when you need something more custom. Requires launch_browser.',
    {
      leaseId: z.string().describe('Your leaseId'),
      expression: z.string().describe('JavaScript expression to evaluate. Can be an async IIFE, e.g. "(async () => { const r = await fetch(\'/api/health\'); return r.status; })()". Return value must be JSON-serializable.'),
      awaitPromise: z.coerce.boolean().optional().describe('Await the result if it is a Promise (default true)'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid when multiple browsers are active'),
    },
    async ({ leaseId, expression, awaitPromise, pid }) => {
      const result = await apiFetch('/api/interact/eval-js', { method: 'POST', body: JSON.stringify({ leaseId, expression, awaitPromise, pid }) })
      if (result.status === 200) return txt(`Result: ${JSON.stringify(result.body.value)}`)
      return err(`eval_js failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'query_selector',
    'Passive read of an element by CSS selector — no side effects. Returns exists, count, text, value (for inputs), optional attribute, and visible flag. Use this instead of focus_selector when you only want to assert something is on the page, to avoid changing focus state. Requires launch_browser.',
    {
      leaseId: z.string().describe('Your leaseId'),
      selector: z.string().describe('CSS selector, e.g. ".username", "button[type=submit]", "input[name=email]"'),
      attribute: z.string().optional().describe('Optional attribute name to read from the first matching element, e.g. "href", "disabled"'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid when multiple browsers are active'),
    },
    async ({ leaseId, selector, attribute, pid }) => {
      const result = await apiFetch('/api/interact/query-selector', { method: 'POST', body: JSON.stringify({ leaseId, selector, attribute, pid }) })
      if (result.status !== 200) return err(`query_selector failed (${result.status}): ${JSON.stringify(result.body)}`)
      const b = result.body as { exists: boolean; count: number; text?: string; value?: string; attribute?: string; visible?: boolean }
      if (!b.exists) return txt(`Not found: ${selector}`)
      const lines = [`Found: ${selector} (count=${b.count}, visible=${b.visible})`]
      if (b.text) lines.push(`text: ${b.text.slice(0, 200)}`)
      if (b.value !== undefined) lines.push(`value: ${String(b.value).slice(0, 200)}`)
      if (b.attribute !== undefined) lines.push(`${attribute}: ${b.attribute}`)
      return txt(lines.join('\n'))
    }
  )

  server.tool(
    'wait_for_selector',
    'Wait until a selector appears on the page (or optionally becomes visible). Uses an in-page MutationObserver so it resolves as soon as the element arrives. Default timeout 5s. Returns quickly — do not add extra sleeps around it. Requires launch_browser.',
    {
      leaseId: z.string().describe('Your leaseId'),
      selector: z.string().describe('CSS selector to wait for'),
      timeoutMs: z.coerce.number().optional().describe('Timeout in milliseconds (default 5000)'),
      visible: z.coerce.boolean().optional().describe('If true, also require the element to have a non-zero bounding box (default false)'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid when multiple browsers are active'),
    },
    async ({ leaseId, selector, timeoutMs, visible, pid }) => {
      const result = await apiFetch('/api/interact/wait-for-selector', { method: 'POST', body: JSON.stringify({ leaseId, selector, timeoutMs, visible, pid }) })
      if (result.status === 200) return txt(`Found: ${selector}`)
      return err(`wait_for_selector failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'wait_for_navigation',
    'Wait for the page main frame to navigate to a new URL. Usage: start this tool in parallel with the action that triggers navigation (e.g. click_selector) — do NOT call it sequentially after the click, or the event may have already fired. In JS: `await Promise.all([click(...), waitForNavigation(...)])`. Optional fromUrl lets you avoid the race: if the URL already differs from fromUrl when the call starts, it short-circuits immediately. Requires launch_browser.',
    {
      leaseId: z.string().describe('Your leaseId'),
      timeoutMs: z.coerce.number().optional().describe('Timeout in milliseconds (default 5000)'),
      fromUrl: z.string().optional().describe('Optional known-previous URL. If current URL already differs, short-circuits success.'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid when multiple browsers are active'),
    },
    async ({ leaseId, timeoutMs, fromUrl, pid }) => {
      const result = await apiFetch('/api/interact/wait-for-navigation', { method: 'POST', body: JSON.stringify({ leaseId, timeoutMs, fromUrl, pid }) })
      if (result.status === 200) return txt(`Navigated to ${result.body.url}`)
      return err(`wait_for_navigation failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )
}
