import Link from 'next/link'
import { useState } from 'react'
import EpisodesPanel from './EpisodesPanel'
import MemosPanel from './MemosPanel'
import MindMap from './MindMap'
import SettingsPanel from './SettingsPanel'

const TABS = [
  { id: 'write', label: '本文' },
  { id: 'memo', label: 'メモ' },
  { id: 'map', label: 'ブレインマップ' },
  { id: 'settings', label: '作品設定' },
]

export default function NovelWorkspace({ novel: initialNovel, episodes, memos, mapNodes }) {
  const [novel, setNovel] = useState(initialNovel)
  const [tab, setTab] = useState('write')

  return (
    <div className="workspace">
      <header className="workspace-head">
        <Link href="/admin" className="back">
          ← 作品一覧
        </Link>
        <h1 className="workspace-title">{novel.title}</h1>
        <span className={novel.status === 'published' ? 'badge badge-public' : 'badge'}>
          {novel.status === 'published' ? '公開中' : '非公開'}
        </span>
        {novel.status === 'published' && (
          <Link href={`/novels/${novel.id}`} className="link" target="_blank">
            公開ページを見る
          </Link>
        )}
      </header>
      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'tab active' : 'tab'}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <main className="workspace-body">
        {tab === 'write' && <EpisodesPanel novelId={novel.id} initialEpisodes={episodes} />}
        {tab === 'memo' && <MemosPanel novelId={novel.id} initialMemos={memos} />}
        {tab === 'map' && <MindMap novelId={novel.id} novelTitle={novel.title} initialNodes={mapNodes} />}
        {tab === 'settings' && (
          <SettingsPanel
            novel={novel}
            onChange={(updated) => setNovel((n) => ({ ...n, ...updated }))}
            onDeleted={() => {
              window.location.href = '/admin'
            }}
          />
        )}
      </main>
    </div>
  )
}
