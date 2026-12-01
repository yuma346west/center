import Head from 'next/head'
import Link from 'next/link'
import { useState } from 'react'
import Sheet from '../../components/Sheet'
import { adminPage } from '../../lib/auth'
import { listNovels } from '../../lib/db'
import { api, formatDate } from '../../lib/client'

export const getServerSideProps = adminPage(async () => ({ props: { novels: listNovels() } }))

export default function AdminHome({ novels }) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const create = async (event) => {
    event.preventDefault()
    if (!title.trim()) return
    setBusy(true)
    setError('')
    try {
      const novel = await api('POST', '/api/admin/novels', { title })
      window.location.href = `/admin/novels/${novel.id}`
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  const logout = async () => {
    await api('POST', '/api/auth/logout')
    window.location.href = '/admin/login'
  }

  return (
    <div className="app-screen">
      <Head>
        <title>執筆ルーム</title>
        <meta name="robots" content="noindex" />
      </Head>
      <header className="large-header">
        <h1>作品</h1>
        <div className="large-header-actions">
          <Link href="/" className="link">
            公開サイト
          </Link>
          <button type="button" className="link-button muted" onClick={logout}>
            ログアウト
          </button>
        </div>
      </header>
      <main className="screen-body">
        <ul className="novel-list">
          {novels.map((novel) => (
            <li key={novel.id}>
              <Link href={`/admin/novels/${novel.id}`} className="novel-card">
                <span className="novel-card-title">
                  {novel.title}
                  <span className={novel.status === 'published' ? 'badge badge-public' : 'badge'}>
                    {novel.status === 'published' ? '公開中' : '非公開'}
                  </span>
                </span>
                <span className="muted small">
                  {novel.episodeCount} 話（公開 {novel.publishedEpisodeCount}） ・ {novel.charCount.toLocaleString()} 文字 ・ 更新{' '}
                  {formatDate(novel.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
          {!novels.length && <li className="empty">まだ作品がありません。右下の「＋」から作り始めましょう。</li>}
        </ul>
      </main>
      <button type="button" className="fab" aria-label="新しい作品を作る" onClick={() => setSheetOpen(true)}>
        ＋
      </button>
      <Sheet open={sheetOpen} title="新しい作品" onClose={() => setSheetOpen(false)}>
        <form className="sheet-form" onSubmit={create}>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="作品のタイトル"
            maxLength={200}
            aria-label="作品のタイトル"
          />
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary btn-large" disabled={busy || !title.trim()}>
            作品を作る
          </button>
        </form>
      </Sheet>
    </div>
  )
}
