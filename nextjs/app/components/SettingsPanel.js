import { useState } from 'react'
import { api } from '../lib/client'
import { useAutosave } from '../lib/useAutosave'
import SaveStatus from './SaveStatus'

export default function SettingsPanel({ novel, onChange, onDeleted }) {
  const [title, setTitle] = useState(novel.title)
  const [synopsis, setSynopsis] = useState(novel.synopsis)
  const [status, setStatus] = useState(novel.status)
  const [error, setError] = useState('')

  const autosave = useAutosave({ title, synopsis }, async (value) => {
    if (!value.title.trim()) throw new Error('タイトルを入力してください')
    onChange(await api('PUT', `/api/admin/novels/${novel.id}`, value))
  })

  const togglePublish = async () => {
    const next = status === 'published' ? 'draft' : 'published'
    setError('')
    try {
      await autosave.flush()
      onChange(await api('PUT', `/api/admin/novels/${novel.id}`, { status: next }))
      setStatus(next)
    } catch (e) {
      setError(e.message)
    }
  }

  const remove = async () => {
    if (!confirm(`作品「${novel.title}」と、すべての話・メモ・ブレインマップを削除します。元に戻せません。よろしいですか？`)) return
    try {
      await api('DELETE', `/api/admin/novels/${novel.id}`)
      onDeleted()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="settings">
      <div className="field">
        <label htmlFor="novel-title">作品タイトル</label>
        <input id="novel-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      </div>
      <div className="field">
        <label htmlFor="novel-synopsis">あらすじ（公開ページに表示されます）</label>
        <textarea id="novel-synopsis" rows={8} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} />
      </div>
      <p>
        <SaveStatus status={autosave.status} onRetry={autosave.flush} />
      </p>
      <div className="field">
        <label>公開設定</label>
        <p className="muted">
          作品を公開すると、公開済みの話だけが読者向けページに表示されます。話ごとの公開は「本文」タブで切り替えます。
        </p>
        <button type="button" className={status === 'published' ? 'btn' : 'btn btn-primary'} onClick={togglePublish}>
          {status === 'published' ? '作品を非公開にする' : '作品を公開する'}
        </button>
        <span className="muted"> 現在: {status === 'published' ? '公開中' : '非公開'}</span>
      </div>
      {error && <p className="error">{error}</p>}
      <hr />
      <button type="button" className="btn btn-danger" onClick={remove}>
        この作品を削除
      </button>
    </div>
  )
}
