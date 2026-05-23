export const API = process.env.VNCPOOL_URL ?? 'https://localhost:7201'

export async function api(path, body, method = 'POST') {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = { _raw: text } }
  return { status: res.status, body: json }
}

export const get = path => api(path, undefined, 'GET')
export const del = path => api(path, undefined, 'DELETE')

export async function checkout() {
  const { status, body } = await api('/api/checkout')
  if (status !== 200) throw new Error(`checkout failed (${status}): ${JSON.stringify(body)}`)
  return body
}

export async function release(leaseId) {
  await api('/api/release', { leaseId })
}

export async function withLease(fn) {
  const lease = await checkout()
  try {
    await fn(lease)
  } finally {
    await release(lease.leaseId)
  }
}

export async function interact(leaseId, path, body) {
  const { status, body: res } = await api(path, { leaseId, ...body })
  if (status !== 200) throw new Error(`${path} failed (${status}): ${JSON.stringify(res)}`)
  return res
}

export const sleep = ms => new Promise(r => setTimeout(r, ms))
