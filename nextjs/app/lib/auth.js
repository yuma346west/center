import crypto from 'crypto'

const COOKIE = 'nw_session'
const MAX_AGE = 60 * 60 * 24 * 14

function adminPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD
  return process.env.NODE_ENV === 'production' ? null : 'admin'
}

export const isLoginConfigured = () => adminPassword() !== null
export const isDevDefaultPassword = () => !process.env.ADMIN_PASSWORD && adminPassword() !== null

function secret() {
  return (
    process.env.SESSION_SECRET ||
    crypto.createHash('sha256').update(`nw-session:${adminPassword() || ''}`).digest('hex')
  )
}

const hmac = (value) => crypto.createHmac('sha256', secret()).update(value).digest('hex')

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest()
  const hb = crypto.createHash('sha256').update(String(b)).digest()
  return crypto.timingSafeEqual(ha, hb)
}

export function checkPassword(input) {
  const password = adminPassword()
  if (password === null || typeof input !== 'string') return false
  return safeEqual(input, password)
}

function createToken() {
  const expires = String(Date.now() + MAX_AGE * 1000)
  return `${expires}.${hmac(expires)}`
}

function verifyToken(token) {
  if (typeof token !== 'string') return false
  const [expires, signature] = token.split('.')
  if (!expires || !signature || !safeEqual(signature, hmac(expires))) return false
  return Number(expires) > Date.now()
}

function parseCookies(header = '') {
  const out = {}
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index > 0) out[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim())
  }
  return out
}

export function isAdmin(req) {
  if (!isLoginConfigured()) return false
  return verifyToken(parseCookies(req.headers.cookie)[COOKIE])
}

function isHttps(req) {
  return req.headers['x-forwarded-proto'] === 'https' || Boolean(req.socket && req.socket.encrypted)
}

function cookie(value, maxAge, req) {
  return [
    `${COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    isHttps(req) ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ')
}

export const sessionCookie = (req) => cookie(createToken(), MAX_AGE, req)
export const clearSessionCookie = (req) => cookie('', 0, req)

export function isSameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host
    return new URL(origin).host === host
  } catch {
    return false
  }
}

export function adminPage(handler) {
  return async (ctx) => {
    if (!isAdmin(ctx.req)) return { redirect: { destination: '/admin/login', permanent: false } }
    return handler ? handler(ctx) : { props: {} }
  }
}
