import { adminRoute, bodyOf } from '../../../../../lib/api'
import { deleteNovel, getNovel, updateNovel } from '../../../../../lib/db'

export default adminRoute({
  GET: (req) => getNovel(req.query.id),
  PUT: (req) => updateNovel(req.query.id, bodyOf(req)),
  DELETE: (req) => deleteNovel(req.query.id),
})
