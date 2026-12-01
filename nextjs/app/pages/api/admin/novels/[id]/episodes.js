import { adminRoute, bodyOf } from '../../../../../lib/api'
import { createEpisode, listEpisodes } from '../../../../../lib/db'

export default adminRoute({
  GET: (req) => listEpisodes(req.query.id),
  POST: (req) => createEpisode(req.query.id, bodyOf(req)),
})
