import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { apiFetch, txt, err } from './api.js'

export function registerNativeTools(server: McpServer): void {
  server.tool(
    'find_window',
    'Find a native desktop app window by title substring or WM_CLASS, and focus it. Call this before click/type/key when testing a native Linux app (Flutter, Electron, GTK, Qt, etc.) so xdotool targets the right window. Do NOT call launch_browser before using this — that switches to CDP mode. Use either titleMatch or classMatch, not both.',
    {
      leaseId: z.string().describe('Your leaseId'),
      titleMatch: z.string().optional().describe('Window title substring to search for, e.g. "MyApp". Use this OR classMatch, not both.'),
      classMatch: z.string().optional().describe('WM_CLASS to search for, e.g. "my_app". Use this OR titleMatch, not both.'),
      focus: z.boolean().optional().describe('Focus the found window (default true). Set false to find without focusing.'),
    },
    async ({ leaseId, titleMatch, classMatch, focus }) => {
      const result = await apiFetch('/api/interact/find-window', { method: 'POST', body: JSON.stringify({ leaseId, titleMatch, classMatch, focus }) })
      if (result.status === 200) {
        const b = result.body
        return txt(`Window found: id=${b.windowId}${b.focused ? ' (focused)' : ''}. Ready for click/type/key.`)
      }
      if (result.status === 404) return err(`No matching window found. Is the app running? Try taking a screenshot first.`)
      return err(`find_window failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'launch_app',
    'Launch a native Linux app (Flutter, GTK, Qt, Electron, etc.) on the leased display. The binary must be inside /vncPoolApps/. After launching, use click/type_text/key/screenshot to interact — do NOT call launch_browser (that switches to Chrome CDP mode). Optionally pass waitForWindow with a title substring to auto-focus the app window once it appears.',
    {
      leaseId: z.string().describe('Your leaseId'),
      binary: z.string().describe('Path to the binary inside /vncPoolApps/, e.g. "/vncPoolApps/myapp/myapp"'),
      args: z.array(z.string()).optional().describe('Command-line arguments to pass to the app'),
      env: z.record(z.string()).optional().describe('Extra environment variables, e.g. {"MY_CONFIG": "/path/to/config.json"}'),
      waitForWindow: z.string().optional().describe('Window title substring to wait for and focus after launch, e.g. "My App". Waits up to 15 seconds.'),
    },
    async ({ leaseId, binary, args, env, waitForWindow }) => {
      const result = await apiFetch('/api/interact/launch-app', { method: 'POST', body: JSON.stringify({ leaseId, binary, args, env, waitForWindow }) })
      if (result.status === 200) {
        const b = result.body
        return txt(`App launched: ${b.binary}\nPID: ${b.pid}${b.windowId ? `\nWindow focused: ${b.windowId}` : ''}\n\nUse click/type_text/key/screenshot to interact.\nDo NOT call launch_browser for this lease — it would switch to CDP mode.`)
      }
      if (result.status === 403) return err(`Security: binary must be inside /vncPoolApps/. Got: ${binary}`)
      return err(`launch_app failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'kill_app',
    'Stop a native app launched with launch_app. Sends SIGTERM to the app process group. The display remains available for launching another app or browser.',
    { leaseId: z.string().describe('Your leaseId') },
    async ({ leaseId }) => {
      const result = await apiFetch('/api/interact/kill-app', { method: 'POST', body: JSON.stringify({ leaseId }) })
      if (result.status === 200) return txt('App killed.')
      if (result.status === 404) return txt('No app running for this lease.')
      return err(`kill_app failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )
}
