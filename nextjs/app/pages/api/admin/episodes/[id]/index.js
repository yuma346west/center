import { adminRoute, bodyOf } from '../../../../../lib/api'
import { deleteEpisode, getEpisode, updateEpisode } from '../../../../../lib/db'

export default adminRoute({
  GET: (req) => getEpisode(req.query.id),
  PUT: (req) => updateEpisode(req.query.id, bodyOf(req)),
  DELETE: (req) => deleteEpisode(req.query.id),
})
