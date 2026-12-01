import { ApiError } from './db'
import { isAdmin, isSameOrigin } from './auth'

export function sendError(res, error) {
  if (error instanceof ApiError) return res.status(error.status).json({ error: error.message })
  console.error(error)
  return res.status(500).json({ error: 'Server error' })
}

export function adminRoute(handlers) {
  return async (req, res) => {
    const handler = handlers[req.method]
    if (!handler) {
      res.setHeader('Allow', Object.keys(handlers))
      return res.status(405).json({ error: 'Method not allowed' })
    }
    try {
      if (!isSameOrigin(req)) throw new ApiError(403, 'Forbidden')
      if (!isAdmin(req)) throw new ApiError(401, 'Unauthorized')
      const result = await handler(req, res)
      return res.status(200).json(result === undefined ? { ok: true } : result)
    } catch (error) {
      return sendError(res, error)
    }
  }
}

export const bodyOf = (req) => (req.body && typeof req.body === 'object' ? req.body : {})
