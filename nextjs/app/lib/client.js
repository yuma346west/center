export async function api(method, url, body) {
  let res
  try {
    res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (cause) {
    const error = new Error('ネットワークに接続できません')
    error.network = true
    error.cause = cause
    throw error
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth/')) window.location.href = '/admin/login'
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export const countChars = (text) => (text || '').replace(/\s/g, '').length

export function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' })
}

export function newClientId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}
