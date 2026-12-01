import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data')
const FILE = path.join(DATA_DIR, 'db.json')

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const LIMITS = {
  title: 200,
  synopsis: 5000,
  episodeBody: 500000,
  memoBody: 100000,
  nodeText: 500,
  nodes: 2000,
}

const emptyDb = () => ({ novels: [], episodes: [], memos: [], maps: [] })

function read() {
  try {
    return { ...emptyDb(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }
  } catch (e) {
    if (e.code === 'ENOENT') return emptyDb()
    throw e
  }
}

function write(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const tmp = `${FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2))
  fs.renameSync(tmp, FILE)
}

// Node is single-threaded and fn is synchronous, so read-modify-write is atomic within one process.
function mutate(fn) {
  const db = read()
  const result = fn(db)
  write(db)
  return result
}

const now = () => new Date().toISOString()
const newId = () => crypto.randomUUID()

function str(value, field, max, { required = false } = {}) {
  if (value === undefined || value === null) value = ''
  if (typeof value !== 'string') throw new ApiError(400, `${field} must be a string`)
  if (value.length > max) throw new ApiError(400, `${field} is too long`)
  if (required && !value.trim()) throw new ApiError(400, `${field} is required`)
  return value
}

function status(value) {
  if (value !== 'draft' && value !== 'published') throw new ApiError(400, 'invalid status')
  return value
}

export const countChars = (text) => (text || '').replace(/\s/g, '').length

function findNovel(db, id) {
  const novel = db.novels.find((n) => n.id === id)
  if (!novel) throw new ApiError(404, 'Novel not found')
  return novel
}

function touchNovel(novel) {
  novel.updatedAt = now()
}

function episodeSummary(e) {
  return {
    id: e.id,
    novelId: e.novelId,
    title: e.title,
    status: e.status,
    order: e.order,
    charCount: countChars(e.body),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    publishedAt: e.publishedAt || null,
  }
}

function sortedEpisodes(db, novelId) {
  return db.episodes.filter((e) => e.novelId === novelId).sort((a, b) => a.order - b.order)
}

// ---- novels ----

export function listNovels() {
  const db = read()
  return db.novels
    .map((n) => {
      const eps = db.episodes.filter((e) => e.novelId === n.id)
      return {
        ...n,
        episodeCount: eps.length,
        publishedEpisodeCount: eps.filter((e) => e.status === 'published').length,
        charCount: eps.reduce((sum, e) => sum + countChars(e.body), 0),
      }
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getNovel(id) {
  return findNovel(read(), id)
}

export function createNovel(input = {}) {
  const title = str(input.title, 'title', LIMITS.title, { required: true }).trim()
  const synopsis = str(input.synopsis, 'synopsis', LIMITS.synopsis)
  return mutate((db) => {
    const novel = { id: newId(), title, synopsis, status: 'draft', createdAt: now(), updatedAt: now() }
    db.novels.push(novel)
    return novel
  })
}

export function updateNovel(id, input = {}) {
  return mutate((db) => {
    const novel = findNovel(db, id)
    if ('title' in input) novel.title = str(input.title, 'title', LIMITS.title, { required: true }).trim()
    if ('synopsis' in input) novel.synopsis = str(input.synopsis, 'synopsis', LIMITS.synopsis)
    if ('status' in input) novel.status = status(input.status)
    touchNovel(novel)
    return novel
  })
}

export function deleteNovel(id) {
  mutate((db) => {
    findNovel(db, id)
    db.novels = db.novels.filter((n) => n.id !== id)
    db.episodes = db.episodes.filter((e) => e.novelId !== id)
    db.memos = db.memos.filter((m) => m.novelId !== id)
    db.maps = db.maps.filter((m) => m.novelId !== id)
  })
}

// ---- episodes ----

export function listEpisodes(novelId) {
  const db = read()
  findNovel(db, novelId)
  return sortedEpisodes(db, novelId).map(episodeSummary)
}

export function getEpisode(id) {
  const episode = read().episodes.find((e) => e.id === id)
  if (!episode) throw new ApiError(404, 'Episode not found')
  return { ...episodeSummary(episode), body: episode.body }
}

export function createEpisode(novelId, input = {}) {
  const body = str(input.body, 'body', LIMITS.episodeBody)
  return mutate((db) => {
    const novel = findNovel(db, novelId)
    const existing = sortedEpisodes(db, novelId)
    const order = existing.length ? existing[existing.length - 1].order + 1 : 1
    const title = str(input.title, 'title', LIMITS.title).trim() || `第${existing.length + 1}話`
    const episode = {
      id: newId(),
      novelId,
      title,
      body,
      status: 'draft',
      order,
      createdAt: now(),
      updatedAt: now(),
      publishedAt: null,
    }
    db.episodes.push(episode)
    touchNovel(novel)
    return { ...episodeSummary(episode), body: episode.body }
  })
}

export function updateEpisode(id, input = {}) {
  return mutate((db) => {
    const episode = db.episodes.find((e) => e.id === id)
    if (!episode) throw new ApiError(404, 'Episode not found')
    if ('title' in input) episode.title = str(input.title, 'title', LIMITS.title).trim() || '無題'
    if ('body' in input) episode.body = str(input.body, 'body', LIMITS.episodeBody)
    if ('status' in input) {
      episode.status = status(input.status)
      if (episode.status === 'published' && !episode.publishedAt) episode.publishedAt = now()
    }
    episode.updatedAt = now()
    touchNovel(findNovel(db, episode.novelId))
    return episodeSummary(episode)
  })
}

export function deleteEpisode(id) {
  mutate((db) => {
    const episode = db.episodes.find((e) => e.id === id)
    if (!episode) throw new ApiError(404, 'Episode not found')
    db.episodes = db.episodes.filter((e) => e.id !== id)
    touchNovel(findNovel(db, episode.novelId))
  })
}

export function moveEpisode(id, direction) {
  if (direction !== 'up' && direction !== 'down') throw new ApiError(400, 'invalid direction')
  return mutate((db) => {
    const episode = db.episodes.find((e) => e.id === id)
    if (!episode) throw new ApiError(404, 'Episode not found')
    const list = sortedEpisodes(db, episode.novelId)
    const index = list.findIndex((e) => e.id === id)
    const target = direction === 'up' ? index - 1 : index + 1
    if (target >= 0 && target < list.length) {
      ;[list[index], list[target]] = [list[target], list[index]]
    }
    list.forEach((e, i) => {
      e.order = i + 1
    })
    return list.map(episodeSummary)
  })
}

// ---- memos ----

export function listMemos(novelId) {
  const db = read()
  findNovel(db, novelId)
  return db.memos.filter((m) => m.novelId === novelId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function createMemo(novelId, input = {}) {
  const title = str(input.title, 'title', LIMITS.title)
  const body = str(input.body, 'body', LIMITS.memoBody)
  return mutate((db) => {
    findNovel(db, novelId)
    const memo = { id: newId(), novelId, title, body, createdAt: now(), updatedAt: now() }
    db.memos.push(memo)
    return memo
  })
}

export function updateMemo(id, input = {}) {
  return mutate((db) => {
    const memo = db.memos.find((m) => m.id === id)
    if (!memo) throw new ApiError(404, 'Memo not found')
    if ('title' in input) memo.title = str(input.title, 'title', LIMITS.title)
    if ('body' in input) memo.body = str(input.body, 'body', LIMITS.memoBody)
    memo.updatedAt = now()
    return memo
  })
}

export function deleteMemo(id) {
  mutate((db) => {
    if (!db.memos.some((m) => m.id === id)) throw new ApiError(404, 'Memo not found')
    db.memos = db.memos.filter((m) => m.id !== id)
  })
}

// ---- brain map ----

function num(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e6) {
    throw new ApiError(400, `${field} must be a number`)
  }
  return Math.round(value * 10) / 10
}

function sanitizeNodes(input) {
  if (!Array.isArray(input) || input.length > LIMITS.nodes) throw new ApiError(400, 'invalid nodes')
  const seen = new Set()
  const nodes = input.map((n) => {
    if (!n || typeof n.id !== 'string' || !/^[\w-]{1,64}$/.test(n.id) || seen.has(n.id)) {
      throw new ApiError(400, 'invalid node id')
    }
    seen.add(n.id)
    const parentId = typeof n.parentId === 'string' ? n.parentId : null
    return {
      id: n.id,
      parentId,
      text: str(n.text, 'text', LIMITS.nodeText),
      x: num(n.x, 'x'),
      y: num(n.y, 'y'),
    }
  })
  const byId = new Map(nodes.map((n) => [n.id, n]))
  for (const node of nodes) {
    if (node.parentId && !byId.has(node.parentId)) node.parentId = null
  }
  for (const node of nodes) {
    let cursor = node
    for (let steps = 0; cursor.parentId && steps <= nodes.length; steps++) cursor = byId.get(cursor.parentId)
    if (cursor.parentId) node.parentId = null
  }
  return nodes
}

export function getMap(novelId) {
  const db = read()
  findNovel(db, novelId)
  const map = db.maps.find((m) => m.novelId === novelId)
  return { nodes: map ? map.nodes : [], updatedAt: map ? map.updatedAt : null }
}

export function saveMap(novelId, input = {}) {
  const nodes = sanitizeNodes(input.nodes)
  return mutate((db) => {
    findNovel(db, novelId)
    let map = db.maps.find((m) => m.novelId === novelId)
    if (!map) {
      map = { novelId, nodes: [], updatedAt: now() }
      db.maps.push(map)
    }
    map.nodes = nodes
    map.updatedAt = now()
    return { nodes: map.nodes, updatedAt: map.updatedAt }
  })
}

// ---- public (published only) ----

export function listPublishedNovels() {
  const db = read()
  return db.novels
    .filter((n) => n.status === 'published')
    .map((n) => {
      const eps = db.episodes.filter((e) => e.novelId === n.id && e.status === 'published')
      const latest = eps.reduce((acc, e) => (e.publishedAt > acc ? e.publishedAt : acc), '')
      return {
        id: n.id,
        title: n.title,
        synopsis: n.synopsis,
        episodeCount: eps.length,
        updatedAt: latest || n.updatedAt,
      }
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function getPublishedNovel(id) {
  const db = read()
  const novel = db.novels.find((n) => n.id === id && n.status === 'published')
  if (!novel) return null
  const episodes = sortedEpisodes(db, id)
    .filter((e) => e.status === 'published')
    .map(({ id, title, publishedAt }) => ({ id, title, publishedAt }))
  return { id: novel.id, title: novel.title, synopsis: novel.synopsis, episodes }
}

export function getPublishedEpisode(novelId, episodeId) {
  const db = read()
  const novel = db.novels.find((n) => n.id === novelId && n.status === 'published')
  if (!novel) return null
  const list = sortedEpisodes(db, novelId).filter((e) => e.status === 'published')
  const index = list.findIndex((e) => e.id === episodeId)
  if (index < 0) return null
  const episode = list[index]
  return {
    novel: { id: novel.id, title: novel.title },
    episode: { id: episode.id, title: episode.title, body: episode.body, publishedAt: episode.publishedAt },
    prev: index > 0 ? { id: list[index - 1].id, title: list[index - 1].title } : null,
    next: index < list.length - 1 ? { id: list[index + 1].id, title: list[index + 1].title } : null,
  }
}
