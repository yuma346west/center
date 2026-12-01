import { adminRoute, bodyOf } from '../../../../lib/api'
import { createNovel, listNovels } from '../../../../lib/db'

export default adminRoute({
  GET: () => listNovels(),
  POST: (req) => createNovel(bodyOf(req)),
})
