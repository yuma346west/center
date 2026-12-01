import { adminRoute, bodyOf } from '../../../../../lib/api'
import { createMemo, listMemos } from '../../../../../lib/db'

export default adminRoute({
  GET: (req) => listMemos(req.query.id),
  POST: (req) => createMemo(req.query.id, bodyOf(req)),
})
