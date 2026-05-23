import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { apiFetch, txt, err } from './api.js'

export function registerLeaseTools(server: McpServer): void {
  server.tool(
    'checkout',
    'Check out a new virtual display (Xvfb). Returns display number and leaseId. Always call validate before running tests.',
    {},
    async () => {
      const result = await apiFetch('/api/checkout', { method: 'POST' })
      if (result.status === 200) {
        const b = result.body
        return txt(`Display checked out successfully.\n\nDISPLAY=${b.display}\nleaseId=${b.leaseId}\nexpiresAt=${b.expiresAt}\n\nSet DISPLAY=${b.display} in your environment before running tests. Call validate with the leaseId before starting.\n\n⚠️  ${b.warning}`)
      }
      if (result.status === 503) return err(`Pool at capacity: ${JSON.stringify(result.body)}`)
      return err(`Checkout failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'validate',
    'Validate that a lease is still active before running tests. Returns the display and expiry time, or an error if the lease has expired.',
    { leaseId: z.string().describe('The leaseId returned by checkout') },
    async ({ leaseId }) => {
      const result = await apiFetch(`/api/validate/${leaseId}`)
      if (result.status === 200) {
        const b = result.body as { display: unknown; expiresAt: unknown; socketAlive: unknown; warning?: string }
        return txt(`Lease is valid.\n\nDISPLAY=${b.display}\nexpiresAt=${b.expiresAt}\nsocketAlive=${b.socketAlive}\n\nSafe to run tests.${b.warning ? `\n\n⚠️  ${b.warning}` : ''}`)
      }
      return err(`Lease is NOT valid (${result.status}): reason=${(result.body as { reason?: string }).reason}. You must call checkout to get a new display before running tests.`)
    }
  )

  server.tool(
    'renew',
    'Extend the lease TTL by 30 minutes. Call this if your tests are running long.',
    { leaseId: z.string().describe('The leaseId to renew') },
    async ({ leaseId }) => {
      const result = await apiFetch('/api/renew', { method: 'POST', body: JSON.stringify({ leaseId }) })
      if (result.status === 200) return txt(`Lease renewed. New expiry: ${result.body.expiresAt}`)
      if (result.status === 410) return err(`Lease already expired or released. Call checkout to get a new display.`)
      return err(`Renew failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'release',
    'Release a display when you are done testing. This immediately kills the Xvfb process.',
    { leaseId: z.string().describe('The leaseId to release') },
    async ({ leaseId }) => {
      const result = await apiFetch('/api/release', { method: 'POST', body: JSON.stringify({ leaseId }) })
      if (result.status === 200) return txt(`Display released successfully.`)
      if (result.status === 410) return txt(`Lease already released or expired — nothing to do.`)
      return err(`Release failed (${result.status}): ${JSON.stringify(result.body)}`)
    }
  )

  server.tool(
    'status',
    'Get an overview of the vncPool — active displays, leases, TTLs.',
    {},
    async () => {
      const result = await apiFetch('/api/status')
      if (result.status !== 200) return err(`Status check failed (${result.status})`)
      const b = result.body as {
        active: number; maxConcurrent: number; totalIssued: number; lastSweeperRun: string | null
        displays: Array<{ display: string; leaseId: string; expiresAt: string; pid: number }>
      }
      const lines = [
        `vncPool Status`,
        `Active: ${b.active} / ${b.maxConcurrent}`,
        `Total issued: ${b.totalIssued}`,
        `Last sweeper run: ${b.lastSweeperRun ?? 'not yet'}`,
        '',
      ]
      if (b.displays.length === 0) lines.push('No active displays.')
      else {
        lines.push('Active displays:')
        for (const d of b.displays) {
          const remaining = Math.round((new Date(d.expiresAt).getTime() - Date.now()) / 60000)
          lines.push(`  ${d.display}  PID=${d.pid}  lease=${d.leaseId.slice(0, 8)}…  expires in ${remaining}m`)
        }
      }
      return txt(lines.join('\n'))
    }
  )

  server.tool(
    'uploads_info',
    'Get information about the shared upload folder available on all vncPool VNC desktops. Files placed here are visible at /vncPoolUploads inside any desktop session and at the host upload directory configured in UPLOADS_DIR. Files are automatically deleted after 7 days — clean up your own files when no longer needed.',
    {},
    async () => {
      const result = await apiFetch('/api/uploads/info')
      if (result.status !== 200) return err(`uploads_info failed (${result.status}): ${JSON.stringify(result.body)}`)
      const b = result.body as { hostPath: string; containerPath: string; retentionDays: number; policy: string }
      return txt([
        `vncPool Shared Upload Folder`,
        ``,
        `Inside VNC desktop: ${b.containerPath}`,
        `On host:            ${b.hostPath}`,
        ``,
        `Policy: ${b.policy}`,
      ].join('\n'))
    }
  )
}
