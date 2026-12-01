import { checkPassword, isLoginConfigured, isSameOrigin, sessionCookie } from '../../../lib/auth'

const attempts = new Map()
const WINDOW_MS = 60 * 1000
const MAX_ATTEMPTS = 5

function throttled(ip) {
  const now = Date.now()
  const entry = attempts.get(ip)
  if (!entry || entry.resetAt < now) {
    attempts.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return false
  }
  entry.count += 1
  return entry.count > MAX_ATTEMPTS
}

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST'])
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Forbidden' })
  if (!isLoginConfigured()) {
    return res.status(503).json({ error: 'ADMIN_PASSWORD が設定されていません' })
  }
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || 'unknown'
  if (throttled(ip)) {
    return res.status(429).json({ error: '試行回数が多すぎます。しばらくしてからやり直してください' })
  }
  const password = req.body && req.body.password
  if (!checkPassword(password)) {
    return res.status(401).json({ error: 'パスワードが違います' })
  }
  attempts.delete(ip)
  res.setHeader('Set-Cookie', sessionCookie(req))
  return res.status(200).json({ ok: true })
}
