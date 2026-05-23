export interface Display {
  id: number
  display_number: number
  pid: number
  vnc_pid: number | null
  pulse_pid: number | null
  lease_id: string
  status: 'checked_out'
  checked_out_at: Date
  expires_at: Date
  no_expiry: boolean
}

export interface DisplayArchive {
  id: number
  display_number: number
  pid: number
  lease_id: string
  checked_out_at: Date
  expires_at: Date
  archived_at: Date
  reason: 'released' | 'expired' | 'restart_cleanup'
}

export interface CheckoutResponse {
  display: string
  leaseId: string
  expiresAt: string
  vncPort: number
}

export interface StatusResponse {
  active: number
  maxConcurrent: number
  totalIssued: number
  displays: Array<{
    id: number
    display: string
    pid: number
    leaseId: string
    checkedOutAt: string
    expiresAt: string
    vncPort: number
  }>
}
