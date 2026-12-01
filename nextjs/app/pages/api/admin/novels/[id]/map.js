import { adminRoute, bodyOf } from '../../../../../lib/api'
import { getMap, saveMap } from '../../../../../lib/db'

export default adminRoute({
  GET: (req) => getMap(req.query.id),
  PUT: (req) => saveMap(req.query.id, bodyOf(req)),
})
