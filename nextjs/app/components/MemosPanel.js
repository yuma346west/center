import { useEffect, useState } from 'react'
import { api, formatDate } from '../lib/client'
import { useAutosave } from '../lib/useAutosave'
import { useDetailNav } from '../lib/useDetailNav'
import MoreMenu from './MoreMenu'
import SaveStatus from './SaveStatus'

function MemoEditor({ memo, onSaved, onDelete, onBack }) {
  const [title, setTitle] = useState(memo.title)
  const [body, setBody] = useState(memo.body)

  const autosave = useAutosave({ title, body }, async (value) => {
    onSaved(await api('PUT', `/api/admin/memos/${memo.id}`, value))
  })

  return (
    <div className="editor">
      <div className="editor-bar">
        <button type="button" className="icon-btn mobile-only" aria-label="メモ一覧に戻る" onClick={onBack}>
          ‹
        </button>
        <input
          className="editor-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="メモのタイトル"
          maxLength={200}
        />
        <SaveStatus status={autosave.status} onRetry={autosave.flush} />
        <MoreMenu items={[{ label: 'このメモを削除', danger: true, onClick: onDelete }]} />
      </div>
      <textarea
        className="editor-body memo-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="設定・伏線・アイデア・調べたことなど、自由に書き留める"
      />
    </div>
  )
}

export default function MemosPanel({ novelId, initialMemos, active }) {
  const [memos, setMemos] = useState(initialMemos)
  const [selectedId, setSelectedId] = useState(initialMemos.length ? initialMemos[0].id : null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const nav = useDetailNav()

  useEffect(() => {
    if (!active) nav.close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const selected = memos.find((m) => m.id === selectedId) || null
  const q = query.trim().toLowerCase()
  const visible = q ? memos.filter((m) => (m.title + '\n' + m.body).toLowerCase().includes(q)) : memos

  const open = (id) => {
    setSelectedId(id)
    nav.open()
  }

  const add = async () => {
    setError('')
    try {
      const memo = await api('POST', `/api/admin/novels/${novelId}/memos`, { title: '新しいメモ', body: '' })
      setMemos((list) => [memo, ...list])
      setQuery('')
      open(memo.id)
    } catch (e) {
      setError(e.message)
    }
  }

  const remove = async () => {
    if (!selected || !confirm(`メモ「${selected.title || '無題'}」を削除します。よろしいですか？`)) return
    try {
      await api('DELETE', `/api/admin/memos/${selected.id}`)
      const rest = memos.filter((m) => m.id !== selected.id)
      setMemos(rest)
      setSelectedId(rest.length ? rest[0].id : null)
      nav.close()
    } catch (e) {
      setError(e.message)
    }
  }

  const replace = (memo) => setMemos((list) => list.map((m) => (m.id === memo.id ? memo : m)))

  return (
    <div className={nav.detail ? 'split show-detail' : 'split'}>
      <aside className="sidebar">
        <div className="sidebar-head">
          <strong>メモ</strong>
          <button type="button" className="btn btn-primary btn-small" onClick={add}>
            ＋ 新規メモ
          </button>
        </div>
        <input
          className="search"
          type="search"
          placeholder="メモを検索"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {error && <p className="error">{error}</p>}
        <ul className="list">
          {visible.map((memo) => (
            <li key={memo.id} className={memo.id === selectedId ? 'list-item active' : 'list-item'}>
              <button type="button" className="list-main" onClick={() => open(memo.id)}>
                <span className="list-title">{memo.title || '無題'}</span>
                <span className="muted small">
                  {formatDate(memo.updatedAt)} ・ {(memo.body || '').slice(0, 24).replace(/\n/g, ' ')}
                </span>
              </button>
            </li>
          ))}
          {!visible.length && <li className="empty">{memos.length ? '一致するメモがありません。' : 'メモはまだありません。'}</li>}
        </ul>
      </aside>
      <section className="pane">
        {selected ? (
          <MemoEditor key={selected.id} memo={selected} onSaved={replace} onDelete={remove} onBack={nav.close} />
        ) : (
          <div className="empty">メモを選ぶか、新規作成してください。</div>
        )}
      </section>
    </div>
  )
}
