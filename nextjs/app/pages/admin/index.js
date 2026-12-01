import Head from 'next/head'
import Link from 'next/link'
import { useState } from 'react'
import { adminPage } from '../../lib/auth'
import { listNovels } from '../../lib/db'
import { api, formatDate } from '../../lib/client'

export const getServerSideProps = adminPage(async () => ({ props: { novels: listNovels() } }))

export default function AdminHome({ novels }) {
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
    <div className="page admin-home">
      <Head>
        <title>管理画面</title>
        <meta name="robots" content="noindex" />
      </Head>
      <header className="page-head">
        <h1>執筆ルーム</h1>
        <span className="mindmap-spacer" />
        <Link href="/" className="link">
          公開サイトを見る
        </Link>
        <button type="button" className="btn btn-small" onClick={logout}>
          ログアウト
        </button>
      </header>
      <form className="new-novel" onSubmit={create}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="新しい作品のタイトル"
          maxLength={200}
          aria-label="新しい作品のタイトル"
        />
        <button className="btn btn-primary" disabled={busy || !title.trim()}>
          作品を作る
        </button>
      </form>
      {error && <p className="error">{error}</p>}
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
        {!novels.length && <li className="empty">まだ作品がありません。タイトルを入力して作り始めましょう。</li>}
      </ul>
    </div>
  )
}
