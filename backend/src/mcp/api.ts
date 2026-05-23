const BASE_URL = process.env.VNCPOOL_URL ?? 'http://127.0.0.1:7200'

export type ApiResult = { status: number; body: Record<string, unknown> }

export async function apiFetch(path: string, options?: RequestInit): Promise<ApiResult> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: options?.body ? { 'Content-Type': 'application/json' } : {},
  })
  const body = await res.json()
  return { status: res.status, body: body as Record<string, unknown> }
}

export const txt = (text: string) => ({ content: [{ type: 'text' as const, text }] })
export const err = (text: string) => ({ content: [{ type: 'text' as const, text }], isError: true })
