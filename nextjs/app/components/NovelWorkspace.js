import Link from 'next/link'
import { useRef, useState } from 'react'
import EpisodesPanel from './EpisodesPanel'
import MemosPanel from './MemosPanel'
import MindMap from './MindMap'
import SettingsPanel from './SettingsPanel'

const icon = (children) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const TABS = [
  {
    id: 'write',
    label: '本文',
    icon: icon(
      <>
        <path d="M4 20h4L19 9l-4-4L4 16v4z" />
        <path d="M13.5 6.5l4 4" />
      </>
    ),
  },
  {
    id: 'memo',
    label: 'メモ',
    icon: icon(
      <>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </>
    ),
  },
  {
    id: 'map',
    label: 'マップ',
    icon: icon(
      <>
        <circle cx="12" cy="12" r="2.5" />
        <circle cx="5" cy="5.5" r="2" />
        <circle cx="19" cy="5.5" r="2" />
        <circle cx="12" cy="20" r="1.8" />
        <path d="M10.2 10.4L6.4 7M13.8 10.4L17.6 7M12 14.5V18.2" />
      </>
    ),
  },
  {
    id: 'settings',
    label: '設定',
    icon: icon(
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
      </>
    ),
  },
]

export default function NovelWorkspace({ novel: initialNovel, episodes, memos, mapNodes }) {
  const [novel, setNovel] = useState(initialNovel)
  const [tab, setTab] = useState('write')
  const mapNodesRef = useRef(mapNodes)

  return (
    <div className="workspace">
      <header className="workspace-head">
        <Link href="/admin" className="back" aria-label="作品一覧に戻る">
          <span className="back-chevron">‹</span>
          <span className="back-label">作品一覧</span>
        </Link>
        <h1 className="workspace-title">{novel.title}</h1>
        <span className={novel.status === 'published' ? 'badge badge-public' : 'badge'}>
          {novel.status === 'published' ? '公開中' : '非公開'}
        </span>
        {novel.status === 'published' && (
          <Link href={`/novels/${novel.id}`} className="link desktop-only" target="_blank">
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
            <span className="tab-icon">{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
      <main className="workspace-body">
        <div className="panel" hidden={tab !== 'write'}>
          <EpisodesPanel novelId={novel.id} initialEpisodes={episodes} active={tab === 'write'} />
        </div>
        <div className="panel" hidden={tab !== 'memo'}>
          <MemosPanel novelId={novel.id} initialMemos={memos} active={tab === 'memo'} />
        </div>
        {tab === 'map' && (
          <div className="panel">
            <MindMap
              novelId={novel.id}
              novelTitle={novel.title}
              initialNodes={mapNodesRef.current}
              onNodesChange={(nodes) => {
                mapNodesRef.current = nodes
              }}
            />
          </div>
        )}
        {tab === 'settings' && (
          <div className="panel">
            <SettingsPanel
              novel={novel}
              onChange={(updated) => setNovel((n) => ({ ...n, ...updated }))}
              onDeleted={() => {
                window.location.href = '/admin'
              }}
            />
          </div>
        )}
      </main>
    </div>
  )
}
