import { adminRoute, bodyOf } from '../../../../../lib/api'
import { moveEpisode } from '../../../../../lib/db'

export default adminRoute({
  POST: (req) => moveEpisode(req.query.id, bodyOf(req).direction),
})
