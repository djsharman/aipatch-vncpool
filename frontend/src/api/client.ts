export interface ActiveDisplay {
  id: number
  display: string
  pid: number
  leaseId: string
  checkedOutAt: string
  expiresAt: string
  vncPort: number
  noExpiry: boolean
}

export interface ArchivedDisplay {
  id: number
  display: string
  pid: number
  leaseId: string
  checkedOutAt: string
  expiresAt: string
  archivedAt: string
  reason: 'released' | 'expired' | 'restart_cleanup'
}

export interface StatusResponse {
  active: number
  maxConcurrent: number
  totalIssued: number
  lastSweeperRun: string | null
  displays: ActiveDisplay[]
  archive: ArchivedDisplay[]
}

export async function fetchStatus(): Promise<StatusResponse> {
  const res = await fetch('/api/status')
  if (!res.ok) throw new Error(`Status fetch failed: ${res.status}`)
  return res.json()
}

export async function adminRelease(id: number): Promise<void> {
  const res = await fetch(`/api/admin/display/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error(`Release failed: ${res.status}`)
}

export async function adminCheckout(): Promise<{ display: string; vncPort: number; leaseId: string; noExpiry: boolean }> {
  const res = await fetch('/api/admin/checkout', { method: 'POST' })
  if (!res.ok) throw new Error(`Checkout failed: ${res.status}`)
  return res.json()
}
