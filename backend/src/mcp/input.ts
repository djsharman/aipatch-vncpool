import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { apiFetch, txt, err } from './api.js'

export function registerInputTools(server: McpServer): void {
  server.tool(
    'click',
    'Click at (x, y) on the leased display. IMPORTANT: get coordinates from ocr_locate — never estimate from screenshots. Use button 1 for left-click (default), 2 for middle, 3 for right. Use clickCount=2 for double-click (e.g. word selection in terminals). Use method="cdp" when clicking inside a browser page — this dispatches trusted CDP Input.dispatchMouseEvent at viewport coordinates, which works reliably with native DOM listeners (e.g. xterm.js, canvas apps). Requires launch_browser to have been called first. Default method="vnc" uses xdotool X11 events.',
    {
      leaseId: z.string().describe('Your leaseId'),
      x: z.coerce.number().describe('X coordinate in pixels'),
      y: z.coerce.number().describe('Y coordinate in pixels'),
      button: z.coerce.number().optional().describe('Mouse button: 1=left (default), 2=middle, 3=right'),
      clickCount: z.coerce.number().optional().describe('Number of clicks. Use 2 for double-click (word selection in terminals), 3 for triple-click (line selection). Default 1.'),
      method: z.enum(['vnc', 'cdp']).optional().describe('Input method: "vnc" (default) uses xdotool X11 events. "cdp" uses CDP Input.dispatchMouseEvent for trusted browser events — use when clicking inside a browser page, especially for apps with native pointer listeners. Requires launch_browser.'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active and using method="cdp".'),
    },
    async ({ leaseId, x, y, button, clickCount, method, pid }) => {
      const result = await apiFetch('/api/interact/click', { method: 'POST', body: JSON.stringify({ leaseId, x, y, button, clickCount, method, pid }) })
      if (result.status === 200) return txt(`Clicked at (${x}, ${y})${(clickCount ?? 1) > 1 ? ` (${clickCount}x)` : ''}${method === 'cdp' ? ' (CDP)' : ''}`)
      return err(`click failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'type_text',
    'Type text into the leased display. After calling launch_browser, this automatically uses Chrome DevTools Protocol (CDP). Without an active browser, uses clipboard paste (xclip + Ctrl+V) — reliable for terminal panes and most native apps. Use method="type" for xdotool raw key events if clipboard paste is not suitable for your app.',
    {
      leaseId: z.string().describe('Your leaseId'),
      text: z.string().describe('Text to type'),
      method: z.enum(['cdp', 'clipboard', 'type']).optional().describe('Input method: "cdp" (auto when browser active), "clipboard" (xclip + Ctrl+V paste — default for native apps), "type" (xdotool key events — use if clipboard paste doesn\'t suit your app)'),
      pasteKey: z.string().optional().describe('Key combo for clipboard paste (default: "ctrl+v"). Use "ctrl+shift+v" for terminal emulators that expect the terminal paste shortcut. Any xdotool key combo syntax works.'),
      pid: z.coerce.number().optional().describe('Target a specific browser by pid (from launch_browser). Required when multiple browsers are active and using CDP.'),
    },
    async ({ leaseId, text, method, pasteKey, pid }) => {
      const result = await apiFetch('/api/interact/type', { method: 'POST', body: JSON.stringify({ leaseId, text, method, pasteKey, pid }) })
      if (result.status === 200) return txt(`Typed: ${text}`)
      return err(`type failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'key',
    'Press a key or key combo on the leased display. Examples: "Return", "Escape", "ctrl+l", "ctrl+a", "alt+F4", "super".',
    {
      leaseId: z.string().describe('Your leaseId'),
      key: z.string().describe('Key name or combo, e.g. "Return", "ctrl+l", "alt+F4"'),
    },
    async ({ leaseId, key }) => {
      const result = await apiFetch('/api/interact/key', { method: 'POST', body: JSON.stringify({ leaseId, key }) })
      if (result.status === 200) return txt(`Pressed key: ${key}`)
      return err(`key failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'drag',
    'Click and drag from (x1, y1) to (x2, y2). Use for drag gestures, text selection, slider adjustment, list reordering, or swipe-style scrolling. durationMs controls gesture speed — longer is smoother (default 300ms). Works with all apps including Flutter and GTK.',
    {
      leaseId: z.string().describe('Your leaseId'),
      x1: z.coerce.number().describe('Drag start X in screen pixels'),
      y1: z.coerce.number().describe('Drag start Y in screen pixels'),
      x2: z.coerce.number().describe('Drag end X in screen pixels'),
      y2: z.coerce.number().describe('Drag end Y in screen pixels'),
      durationMs: z.coerce.number().optional().describe('Total gesture duration in ms (default 300). Increase for smoother/slower drags.'),
    },
    async ({ leaseId, x1, y1, x2, y2, durationMs }) => {
      const result = await apiFetch('/api/interact/drag', { method: 'POST', body: JSON.stringify({ leaseId, x1, y1, x2, y2, durationMs }) })
      if (result.status === 200) return txt(`Dragged from (${x1}, ${y1}) to (${x2}, ${y2})`)
      return err(`drag failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'scroll',
    'Scroll the mouse wheel at a given position. direction is "up" or "down", clicks is the number of wheel clicks (default 3). Uses xdotool — works on native Linux apps. For web content in Chrome, prefer scrolling via keyboard (key: "Page_Down") or CDP.',
    {
      leaseId: z.string().describe('Your leaseId'),
      x: z.coerce.number().describe('X coordinate to scroll at'),
      y: z.coerce.number().describe('Y coordinate to scroll at'),
      direction: z.enum(['up', 'down']).describe('Scroll direction'),
      clicks: z.coerce.number().optional().describe('Number of wheel clicks (default 3)'),
    },
    async ({ leaseId, x, y, direction, clicks }) => {
      const result = await apiFetch('/api/interact/scroll', { method: 'POST', body: JSON.stringify({ leaseId, x, y, direction, clicks }) })
      if (result.status === 200) return txt(`Scrolled ${direction} ${clicks ?? 3} click(s) at (${x}, ${y})`)
      return err(`scroll failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )
}
