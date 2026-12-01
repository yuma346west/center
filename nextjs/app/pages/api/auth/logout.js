import { clearSessionCookie, isSameOrigin } from '../../../lib/auth'

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST'])
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Forbidden' })
  res.setHeader('Set-Cookie', clearSessionCookie(req))
  return res.status(200).json({ ok: true })
}
