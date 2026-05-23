import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { apiFetch, txt, err } from './api.js'

export function registerScreenTools(server: McpServer): void {
  server.tool(
    'screenshot',
    'Take a screenshot of the leased display and save it to the configured screenshots directory (SCREENSHOTS_DIR). The filename is auto-generated as YYYY-MM-DD_HH-MM-SS_xxxxx.png — unique and human-readable. Returns the full path; read it with the Read tool to view the image.',
    {
      leaseId: z.string().describe('Your leaseId'),
      filename: z.string().optional().describe('Optional filename override (without extension). Leave blank — the auto-generated name is always unique and descriptive.'),
    },
    async ({ leaseId, filename }) => {
      const result = await apiFetch('/api/interact/screenshot', { method: 'POST', body: JSON.stringify({ leaseId, filename }) })
      if (result.status === 200) return txt(`Screenshot saved to: ${result.body.path}\n\nUse the Read tool to view it.`)
      return err(`screenshot failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'screenshot_region',
    'Capture a cropped region of the display at full resolution. Use this to zoom in on a specific area — read form fields, error messages, small text, icon states, or any detail that is hard to see in a full screenshot. Provide the top-left corner (x, y) and dimensions (width, height) in screen pixels. Use scale=2 to enlarge small text for better readability. Returns the file path — use the Read tool to view the image.',
    {
      leaseId: z.string().describe('Your leaseId'),
      x: z.coerce.number().describe('Left edge of the region in pixels'),
      y: z.coerce.number().describe('Top edge of the region in pixels'),
      width: z.coerce.number().describe('Region width in pixels'),
      height: z.coerce.number().describe('Region height in pixels'),
      scale: z.coerce.number().optional().describe('Upscale factor (1-4, default 1). Use 2 to double the size for readability.'),
      filename: z.string().optional().describe('Optional filename (auto-generated if omitted)'),
    },
    async ({ leaseId, x, y, width, height, scale, filename }) => {
      const result = await apiFetch('/api/interact/screenshot-region', { method: 'POST', body: JSON.stringify({ leaseId, x, y, width, height, scale, filename }) })
      if (result.status !== 200) return err(`screenshot_region failed (${result.status}): ${JSON.stringify(result.body)}`)
      const b = result.body as { path: string; region: { x: number; y: number; width: number; height: number }; outputSize: { width: number; height: number }; scale: number }
      return txt(`Region screenshot saved to: ${b.path}\nRegion: (${b.region.x}, ${b.region.y}) ${b.region.width}x${b.region.height}\nOutput size: ${b.outputSize.width}x${b.outputSize.height} (scale ${b.scale}x)\n\nUse the Read tool to view it.`)
    }
  )

  server.tool(
    'ocr_locate',
    'Find text on screen using OCR and return its exact pixel coordinates and bounding boxes. Works on any app in any build mode — no special instrumentation needed. Use this to find UI elements by their text label, verify UI state, or discover what text is visible on screen. For clickable elements, use the returned center coordinates with the click tool.',
    {
      leaseId: z.string().describe('Active VNC lease ID'),
      query: z.string().optional().describe('Text to find on screen. Omit with matchMode "all" to get everything.'),
      matchMode: z.enum(['exact', 'contains', 'all']).default('exact').describe('How to match: exact, substring, or return all text'),
    },
    async ({ leaseId, query, matchMode }) => {
      const result = await apiFetch('/api/interact/ocr-locate', { method: 'POST', body: JSON.stringify({ leaseId, query, matchMode }) })
      if (result.status !== 200) return err(`ocr_locate failed (${result.status}): ${JSON.stringify(result.body)}`)
      const body = result.body as { matches: Array<{ text: string; center: { x: number; y: number }; confidence: number }> }
      if (body.matches.length === 0) return txt(`No text matching "${query ?? '*'}" found on screen.`)
      const lines = body.matches.map((m, i) => `${i + 1}. "${m.text}" at (${m.center.x}, ${m.center.y}) [confidence: ${m.confidence}%]`)
      return txt(`Found ${body.matches.length} match(es):\n${lines.join('\n')}\n\nFull data:\n${JSON.stringify(body.matches, null, 2)}`)
    }
  )
}
