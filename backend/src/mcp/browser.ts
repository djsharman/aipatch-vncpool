import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { apiFetch, txt, err } from './api.js'

export function registerBrowserTools(server: McpServer): void {
  server.tool(
    'launch_browser',
    'Launch Chrome on the leased display, maximised and ready for testing. Handles all required flags automatically and picks a free DevTools debug port. Returns pid and debug port. You can launch multiple browsers on the same lease — use the returned pid to target a specific browser in navigate, click_selector, close_browser, etc. Wait ~4 seconds after calling before taking a screenshot.',
    {
      leaseId: z.string().describe('Your leaseId'),
      url: z.string().describe('URL to open, e.g. "https://example.com/"'),
    },
    async ({ leaseId, url }) => {
      const result = await apiFetch('/api/interact/browser', { method: 'POST', body: JSON.stringify({ leaseId, url }) })
      if (result.status !== 200) return err(`launch_browser failed (${result.status}): ${JSON.stringify(result.body)}`)
      const { pid, debugPort } = result.body
      return txt(`Chrome launched.\n\npid=${pid}\ndebugPort=${debugPort}\n\nUse pid=${pid} to target this browser in navigate, close_browser, focus_browser, etc.\nWait ~4 seconds then take a screenshot to confirm it loaded.`)
    }
  )

  server.tool(
    'close_browser',
    'Close a specific Chrome browser by pid. The display and other browsers remain available. Get the pid from launch_browser response. Use this to clean up browsers during tests instead of releasing the entire lease.',
    {
      leaseId: z.string().describe('Your leaseId'),
      pid: z.coerce.number().describe('The browser pid returned by launch_browser'),
    },
    async ({ leaseId, pid }) => {
      const result = await apiFetch('/api/interact/close-browser', { method: 'POST', body: JSON.stringify({ leaseId, pid }) })
      if (result.status === 200) return txt(`Browser (pid ${pid}) closed.`)
      if (result.status === 404) return err(`No browser with pid ${pid} for this lease.`)
      return err(`close_browser failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'focus_browser',
    'Raise a specific Chrome browser window to the front by pid. Use when multiple browsers are running and you need one visible for screenshots or xdotool interaction. Get the pid from launch_browser response.',
    {
      leaseId: z.string().describe('Your leaseId'),
      pid: z.coerce.number().describe('The browser pid returned by launch_browser'),
    },
    async ({ leaseId, pid }) => {
      const result = await apiFetch('/api/interact/focus-browser', { method: 'POST', body: JSON.stringify({ leaseId, pid }) })
      if (result.status === 200) return txt(`Browser (pid ${pid}) focused and raised to front.`)
      if (result.status === 404) return err(`No visible window for browser pid ${pid}.`)
      return err(`focus_browser failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'navigate',
    'Navigate the browser to a URL. Requires launch_browser to have been called first. Use this instead of ctrl+l to change pages.',
    {
      leaseId: z.string().describe('Your leaseId'),
      url: z.string().describe('URL to navigate to'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active.'),
    },
    async ({ leaseId, url, pid }) => {
      const result = await apiFetch('/api/interact/navigate', { method: 'POST', body: JSON.stringify({ leaseId, url, pid }) })
      if (result.status === 200) return txt(`Navigated to ${url}`)
      return err(`navigate failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'window_state',
    'Get the current Chrome browser window state and dimensions. Returns windowState (normal/maximized/minimized/fullscreen) plus width, height, left, top in pixels. Call this before resize_browser to check if the window is maximized — resizing a maximized window requires restoring it first (resize_browser handles this automatically).',
    {
      leaseId: z.string().describe('Your leaseId'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active.'),
    },
    async ({ leaseId, pid }) => {
      const url = pid !== undefined ? `/api/interact/window-state/${leaseId}?pid=${pid}` : `/api/interact/window-state/${leaseId}`
      const result = await apiFetch(url)
      if (result.status === 200) {
        const b = result.body
        return txt(`Window state: ${b.windowState}\nSize: ${b.width}x${b.height}\nPosition: (${b.left}, ${b.top})`)
      }
      return err(`window_state failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'resize_browser',
    'Resize or change the state of the Chrome browser window. Provide width+height to set dimensions (automatically restores from maximized first). Provide state to maximize/restore/minimize/fullscreen without changing dimensions. Both can be combined. Requires launch_browser.',
    {
      leaseId: z.string().describe('Your leaseId'),
      width: z.coerce.number().optional().describe('Window width in pixels, e.g. 1280. Must be provided with height.'),
      height: z.coerce.number().optional().describe('Window height in pixels, e.g. 800. Must be provided with width.'),
      state: z.enum(['normal', 'maximized', 'minimized', 'fullscreen']).optional().describe('Window state. Use "maximized" to maximize, "normal" to restore. If omitted when resizing, defaults to "normal".'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active.'),
    },
    async ({ leaseId, width, height, state, pid }) => {
      const result = await apiFetch('/api/interact/resize', { method: 'POST', body: JSON.stringify({ leaseId, width, height, state, pid }) })
      if (result.status !== 200) return err(`resize_browser failed (${result.status}): ${JSON.stringify(result.body)}`)
      const parts: string[] = []
      if (width !== undefined && height !== undefined) parts.push(`resized to ${width}x${height}`)
      if (state) parts.push(`state → ${state}`)
      return txt(`Browser window: ${parts.join(', ')}`)
    }
  )
}
