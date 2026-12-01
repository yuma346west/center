import { useEffect, useState } from 'react'
import { api, countChars, formatDate } from '../lib/client'
import { useAutosave } from '../lib/useAutosave'
import SaveStatus from './SaveStatus'

function EpisodeEditor({ episode, onSaved, onStatusChange, onDelete }) {
  const [title, setTitle] = useState(episode.title)
  const [body, setBody] = useState(episode.body)
  const [status, setStatus] = useState(episode.status)
  const [busy, setBusy] = useState(false)

  const autosave = useAutosave({ title, body }, async (value) => {
    const summary = await api('PUT', `/api/admin/episodes/${episode.id}`, value)
    onSaved(summary)
  })

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 's') {
        event.preventDefault()
        autosave.flush()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [autosave])

  const togglePublish = async () => {
    const next = status === 'published' ? 'draft' : 'published'
    setBusy(true)
    try {
      await autosave.flush()
      const summary = await api('PUT', `/api/admin/episodes/${episode.id}`, { status: next })
      setStatus(next)
      onStatusChange(summary)
    } catch (error) {
      alert(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="editor">
      <div className="editor-bar">
        <input
          className="editor-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="話のタイトル"
          maxLength={200}
        />
        <span className="muted">{countChars(body).toLocaleString()} 文字</span>
        <SaveStatus status={autosave.status} onRetry={autosave.flush} />
        <button type="button" className={status === 'published' ? 'btn' : 'btn btn-primary'} disabled={busy} onClick={togglePublish}>
          {status === 'published' ? '非公開に戻す' : '公開する'}
        </button>
        <button type="button" className="btn btn-danger" onClick={onDelete}>
          削除
        </button>
      </div>
      <textarea
        className="editor-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="ここに本文を書く"
        spellCheck={false}
      />
    </div>
  )
}

export default function EpisodesPanel({ novelId, initialEpisodes }) {
  const [episodes, setEpisodes] = useState(initialEpisodes)
  const [current, setCurrent] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const [error, setError] = useState('')
  const [collapsed, setCollapsed] = useState(false)

  const select = async (id) => {
    if (current && current.id === id) return
    setError('')
    setLoadingId(id)
    try {
      const episode = await api('GET', `/api/admin/episodes/${id}`)
      setCurrent(episode)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingId(null)
    }
  }

  useEffect(() => {
    if (initialEpisodes.length) select(initialEpisodes[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const replaceSummary = (summary) =>
    setEpisodes((list) => list.map((e) => (e.id === summary.id ? { ...e, ...summary } : e)))

  const add = async () => {
    setError('')
    try {
      const created = await api('POST', `/api/admin/novels/${novelId}/episodes`, {})
      const { body, ...summary } = created
      setEpisodes((list) => [...list, summary])
      setCurrent(created)
    } catch (e) {
      setError(e.message)
    }
  }

  const move = async (id, direction) => {
    try {
      setEpisodes(await api('POST', `/api/admin/episodes/${id}/move`, { direction }))
    } catch (e) {
      setError(e.message)
    }
  }

  const remove = async () => {
    if (!current || !confirm(`「${current.title}」を削除します。元に戻せません。よろしいですか？`)) return
    try {
      await api('DELETE', `/api/admin/episodes/${current.id}`)
      const rest = episodes.filter((e) => e.id !== current.id)
      setEpisodes(rest)
      setCurrent(null)
      if (rest.length) select(rest[0].id)
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className={`split ${collapsed ? 'split-collapsed' : ''}`}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <strong>話一覧</strong>
          <button type="button" className="btn btn-primary btn-small" onClick={add}>
            ＋ 新しい話
          </button>
        </div>
        {error && <p className="error">{error}</p>}
        <ul className="list">
          {episodes.map((episode, index) => (
            <li key={episode.id} className={current && current.id === episode.id ? 'list-item active' : 'list-item'}>
              <button type="button" className="list-main" onClick={() => select(episode.id)}>
                <span className="list-title">
                  {loadingId === episode.id ? '読み込み中… ' : ''}
                  {episode.title}
                </span>
                <span className="muted small">
                  {episode.status === 'published' ? '公開' : '下書き'} ・ {episode.charCount.toLocaleString()} 文字 ・{' '}
                  {formatDate(episode.updatedAt)}
                </span>
              </button>
              <span className="list-actions">
                <button type="button" aria-label="上へ" disabled={index === 0} onClick={() => move(episode.id, 'up')}>
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="下へ"
                  disabled={index === episodes.length - 1}
                  onClick={() => move(episode.id, 'down')}
                >
                  ↓
                </button>
              </span>
            </li>
          ))}
          {!episodes.length && <li className="empty">まだ話がありません。「新しい話」から書き始めましょう。</li>}
        </ul>
      </aside>
      <section className="pane">
        <button type="button" className="sidebar-toggle" onClick={() => setCollapsed((v) => !v)}>
          {collapsed ? '一覧を表示' : '集中モード（一覧を隠す）'}
        </button>
        {current ? (
          <EpisodeEditor
            key={current.id}
            episode={current}
            onSaved={replaceSummary}
            onStatusChange={replaceSummary}
            onDelete={remove}
          />
        ) : (
          <div className="empty">左の一覧から話を選ぶか、新しい話を作成してください。</div>
        )}
      </section>
    </div>
  )
}
