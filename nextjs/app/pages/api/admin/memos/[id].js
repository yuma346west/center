import { adminRoute, bodyOf } from '../../../../lib/api'
import { deleteMemo, updateMemo } from '../../../../lib/db'

export default adminRoute({
  PUT: (req) => updateMemo(req.query.id, bodyOf(req)),
  DELETE: (req) => deleteMemo(req.query.id),
})
